/**
 * The Indra OCR pipeline core: line detection, CTC line recognition and
 * reading order, on an injected ONNX Runtime. The models are Datalab's
 * (https://huggingface.co/datalab-to/indra-ocr); this is a port of the parts of
 * `indra-ocr` that read a single image.
 */

import {decodeLines, scaleBoxes} from './detect'
import {cropLine, isDarkLine, padLines, pageToInput} from './image'
import {ctcGreedy} from './recognize'
import {
  type GrayImage,
  type OcrLine,
  type OcrModelFile,
  type OcrModelLoader,
  type OcrProgress,
  type OcrSession,
  type OcrSessionFactory,
  type OcrTensor,
} from './types'
import {type OcrVocab, parseVocab} from './vocab'

/** Files the pipeline needs, downloaded from {@link OCR_MODEL_URL}. */
export const OCR_MODEL_FILES = ['det.onnx', 'rec.onnx', 'meta.json'] as const

/** Datalab's Indra OCR models (default variant, multilingual recognizer). */
export const OCR_MODEL_URL =
  'https://huggingface.co/datalab-to/indra-ocr/resolve/v1.2.0/'

/** A line under this mean peak probability gets no text. */
const MIN_CONFIDENCE = 0.5

type OcrMeta = {
  detLongSide: number
  recHeight: number
  recWindow: number
  vocab: OcrVocab
}

type RawMeta = {
  det_long_side?: number
  rec_height?: number
  rec_window?: number
  vocab?: string | {blank?: number; chars: string[]}
}

function parseMeta(json: string): OcrMeta {
  const data = JSON.parse(json) as RawMeta
  if (data.vocab === undefined) {
    throw new Error('The OCR model metadata has no vocabulary')
  }
  return {
    detLongSide: Number(data.det_long_side ?? 1024),
    recHeight: Number(data.rec_height ?? 32),
    recWindow: Number(data.rec_window ?? 1),
    vocab: parseVocab(data.vocab),
  }
}

const floatTensor = (data: Float32Array, dims: number[]): OcrTensor => ({
  type: 'float32',
  data,
  dims,
})

/**
 * Groups lines into rows and orders each row left to right. The reference
 * pipeline's order model does more (columns, tables); a row sweep is enough
 * for the single-column images alt text is written for.
 */
function readingOrder(lines: OcrLine[]): OcrLine[] {
  if (lines.length < 2) return lines
  const heights = lines
    .map(line => line.box[3] - line.box[1])
    .sort((a, b) => a - b)
  const tolerance = Math.max(1, heights[heights.length >> 1] * 0.5)
  const centerY = (line: OcrLine) => (line.box[1] + line.box[3]) / 2
  const sorted = [...lines].sort((a, b) => centerY(a) - centerY(b))

  const rows: OcrLine[][] = []
  for (const line of sorted) {
    const row = rows[rows.length - 1]
    if (row && Math.abs(centerY(line) - centerY(row[0])) <= tolerance)
      row.push(line)
    else rows.push([line])
  }
  return rows.flatMap(row => row.sort((a, b) => a.box[0] - b.box[0]))
}

export class OcrPipeline {
  private constructor(
    private readonly det: OcrSession,
    private readonly rec: OcrSession,
    private readonly meta: OcrMeta,
  ) {}

  /**
   * Downloads the models through `loadModel`, then builds their sessions with
   * `createSession`.
   */
  static async load(
    loadModel: OcrModelLoader,
    createSession: OcrSessionFactory,
    onProgress?: (progress: OcrProgress) => void,
  ): Promise<OcrPipeline> {
    const files = new Map<string, OcrModelFile>()
    for (const [i, name] of OCR_MODEL_FILES.entries()) {
      files.set(
        name,
        await loadModel(name, progress =>
          onProgress?.({
            stage: 'download',
            progress: (i + progress) / OCR_MODEL_FILES.length,
          }),
        ),
      )
    }

    onProgress?.({stage: 'load'})
    const det = await createSession(files.get('det.onnx')!)
    const rec = await createSession(files.get('rec.onnx')!)

    const metaFile = files.get('meta.json')!
    if (!metaFile.bytes) {
      throw new Error('The OCR model metadata was not downloaded')
    }
    const meta = parseMeta(new TextDecoder().decode(metaFile.bytes))
    return new OcrPipeline(det, rec, meta)
  }

  /** Every recognized line of the page, in reading order. */
  async readLines(gray: GrayImage): Promise<OcrLine[]> {
    const {input, width, height, scale} = pageToInput(
      gray,
      this.meta.detLongSide,
    )
    const detected = await this.det.run({
      x: floatTensor(input, [1, 1, height, width]),
    })
    const out = detected.out
    const outHeight = out.dims[2]
    const outWidth = out.dims[3]
    const plane = outHeight * outWidth
    const data = out.data as Float32Array

    const boxes = scaleBoxes(
      decodeLines(
        data.subarray(0, plane),
        data.subarray(plane, 2 * plane),
        data.subarray(2 * plane, 3 * plane),
        outHeight,
        outWidth,
      ),
      scale,
      gray.width,
      gray.height,
    )
    if (boxes.length === 0) return []

    const dark = boxes.map(({box}) => isDarkLine(gray, box))
    const crops = boxes.map(({box}, i) =>
      cropLine(gray, box, {
        height: this.meta.recHeight,
        window: this.meta.recWindow,
        dark: dark[i],
      }),
    )
    const batch = padLines(crops)

    const read = await this.rec.run({
      x: floatTensor(batch.data, batch.dims),
      widths: {type: 'int64', data: batch.widths, dims: [batch.widths.length]},
    })
    const ids = read.ids
    const lengths = read.lengths
    const logits = read.logits.data as Float32Array
    const timesteps = ids.dims[1]
    const classes = logits.length / (ids.dims[0] * timesteps)

    const lines: OcrLine[] = []
    for (let i = 0; i < boxes.length; i++) {
      const length = Number(lengths.data[i])
      const rowIds = ids.data.subarray(i * timesteps, i * timesteps + length)
      const rowLogits = logits.subarray(
        i * timesteps * classes,
        (i * timesteps + length) * classes,
      )
      const {text, confidence} = ctcGreedy(
        rowIds,
        rowLogits,
        length,
        classes,
        this.meta.vocab,
      )
      if (!text.trim() || confidence < MIN_CONFIDENCE) continue
      lines.push({text, confidence, box: boxes[i].box})
    }
    return readingOrder(lines)
  }

  /** The page's text, one line per row, or an empty string when it has none. */
  async readText(gray: GrayImage): Promise<string> {
    const lines = await this.readLines(gray)
    return lines
      .map(line => line.text.trim())
      .filter(Boolean)
      .join('\n')
  }
}
