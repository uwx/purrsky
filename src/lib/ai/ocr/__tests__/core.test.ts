import {cropLine, isDarkLine, padLines, pageToInput} from '../image'
import {OcrPipeline} from '../pipeline'
import {ctcGreedy} from '../recognize'
import {type OcrModelFile, type OcrSession} from '../types'
import {decodeVocab, parseVocab} from '../vocab'

describe('vocab', () => {
  it('parses the vocabulary JSON string of meta.json', () => {
    const vocab = parseVocab('{"blank": 0, "chars": ["a", "b"]}')
    expect(vocab.chars).toEqual(['a', 'b'])
  })

  it('rejects a vocabulary whose blank is not class 0', () => {
    expect(() => parseVocab('{"blank": 1, "chars": ["a"]}')).toThrow(/blank=0/)
  })

  it('decodes ids, skipping the blank and out-of-range classes', () => {
    expect(decodeVocab({chars: ['H', 'i', '!']}, [1, 2, 0, 3, 9])).toBe('Hi!')
  })

  it('keeps a space between a LaTeX command and a following letter', () => {
    const vocab = {chars: ['\\alpha', 'x', '1']}
    expect(decodeVocab(vocab, [1, 2])).toBe('\\alpha x')
    expect(decodeVocab(vocab, [1, 3])).toBe('\\alpha1')
  })
})

describe('ctcGreedy', () => {
  // Two classes: blank and one token, with logits that make the peak certain.
  const logits = [10, 0, 10, 0, 10, 0, 10, 0, 10, 0, 10, 0]

  it('collapses repeats and drops blanks', () => {
    const ids = [1, 1, 0, 1, 1]
    const reading = ctcGreedy(ids, logits, ids.length, 2, {chars: ['a']})
    expect(reading.text).toBe('aa')
    expect(reading.ids).toEqual([1, 1])
    expect(reading.confidence).toBeCloseTo(1)
  })

  it('reports no confidence when every frame is blank', () => {
    const reading = ctcGreedy([0, 0], logits, 2, 2, {chars: ['a']})
    expect(reading.text).toBe('')
    expect(reading.confidence).toBe(0)
  })
})

describe('image preprocessing', () => {
  const page = {
    data: new Uint8Array(40 * 20).fill(255),
    width: 40,
    height: 20,
  }

  it('scales the long side and pads to a multiple of 32', () => {
    const {input, width, height, scale} = pageToInput(page, 64)
    expect(scale).toBe(1.6)
    expect(width % 32).toBe(0)
    expect(height % 32).toBe(0)
    expect(input).toHaveLength(width * height)
    // white paper is 0 ink, the padding is 0 too
    expect(input.every(value => value === 0)).toBe(true)
  })

  it('pads a batch to the widest line and keeps the true widths', () => {
    const line = (width: number) => ({
      ink: new Float32Array(32 * width).fill(0.5),
      width,
      height: 32,
    })
    const {data, dims, widths} = padLines([line(5), line(37)])
    expect(dims).toEqual([2, 1, 32, 40])
    expect(Array.from(widths)).toEqual([5n, 37n])
    expect(data).toHaveLength(2 * 32 * 40)
  })

  it('recognizes a dark ground with light text', () => {
    const data = new Uint8Array(100 * 40).fill(240)
    for (let y = 10; y < 30; y++) {
      for (let x = 20; x < 80; x++) data[y * 100 + x] = 20
    }
    const gray = {data, width: 100, height: 40}
    expect(isDarkLine(gray, [15, 5, 85, 35])).toBe(true)
    expect(
      isDarkLine(
        {...gray, data: new Uint8Array(100 * 40).fill(240)},
        [15, 5, 85, 35],
      ),
    ).toBe(false)
  })

  it('crops a line to the requested height with the text scale', () => {
    const line = cropLine(page, [5, 5, 35, 15], {height: 32, window: 1})
    expect(line.height).toBe(32)
    // 36 crop columns x 32 / 14 crop rows, as the reference pipeline computes it.
    expect(line.width).toBe(82)
    expect(line.ink).toHaveLength(line.width * 32)
  })
})

describe('OcrPipeline', () => {
  const meta = JSON.stringify({
    det_long_side: 64,
    rec_height: 32,
    rec_window: 1,
    vocab: '{"blank": 0, "chars": ["H", "i"]}',
  })

  const loadModel = (
    name: string,
    onProgress?: (progress: number) => void,
  ): Promise<OcrModelFile> => {
    onProgress?.(1)
    return Promise.resolve({
      name,
      bytes:
        name === 'meta.json'
          ? new TextEncoder().encode(meta)
          : new Uint8Array([0]),
    })
  }

  // One horizontal line across the middle of the page.
  const det = (): OcrSession => ({
    inputNames: ['x'],
    outputNames: ['out'],
    run(feeds) {
      const [, , height, width] = feeds.x.dims
      const h = height / 2
      const w = width / 2
      const plane = h * w
      const data = new Float32Array(3 * plane)
      for (let y = h / 2 - 1; y <= h / 2 + 1; y++) {
        for (let x = 4; x < w - 4; x++) {
          data[y * w + x] = 20
          data[plane + y * w + x] = 6
          data[2 * plane + y * w + x] = 6
        }
      }
      return Promise.resolve({
        out: {type: 'float32' as const, data, dims: [1, 3, h, w]},
      })
    },
  })

  const rec = (): OcrSession => ({
    inputNames: ['x', 'widths'],
    outputNames: ['ids', 'lengths', 'logits'],
    run(feeds) {
      const batch = feeds.x.dims[0]
      const timesteps = 3
      const classes = 3
      const ids = new BigInt64Array(batch * timesteps)
      const logits = new Float32Array(batch * timesteps * classes)
      for (let b = 0; b < batch; b++) {
        ids.set([1n, 2n, 0n], b * timesteps)
        for (let t = 0; t < timesteps; t++)
          logits[(b * timesteps + t) * classes] = 10
      }
      return Promise.resolve({
        ids: {type: 'int64' as const, data: ids, dims: [batch, timesteps]},
        lengths: {
          type: 'int64' as const,
          data: new BigInt64Array(batch).fill(3n),
          dims: [batch],
        },
        logits: {
          type: 'float32' as const,
          data: logits,
          dims: [batch, timesteps, classes],
        },
      })
    },
  })

  const sessionFactory = (model: OcrModelFile) => {
    if (model.name === 'det.onnx') return Promise.resolve(det())
    if (model.name === 'rec.onnx') return Promise.resolve(rec())
    return Promise.reject(new Error(`unexpected model ${model.name}`))
  }

  const page = {
    data: new Uint8Array(64 * 32).fill(255),
    width: 64,
    height: 32,
  }

  it('reads the detected lines through the recognizer', async () => {
    const progress: string[] = []
    const pipeline = await OcrPipeline.load(loadModel, sessionFactory, p =>
      progress.push(p.stage),
    )
    expect(progress).toEqual(['download', 'download', 'download', 'load'])

    const lines = await pipeline.readLines(page)
    expect(lines).toHaveLength(1)
    expect(lines[0].text).toBe('Hi')
    expect(lines[0].confidence).toBeCloseTo(1)
    expect(await pipeline.readText(page)).toBe('Hi')
  })
})
