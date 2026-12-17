/**
 * Runs the Indra OCR pipeline in the on-device web worker: models are
 * downloaded from Hugging Face once and kept in the Cache API, inference runs
 * on ONNX Runtime Web's wasm backend.
 */

import * as ort from 'onnxruntime-web/webgpu'

import {rgbaToGray} from './image'
import {OCR_MODEL_URL, OcrPipeline} from './pipeline'
import {
  type OcrModelFile,
  type OcrProgress,
  type OcrSession,
  type OcrTensor,
} from './types'

const CACHE_NAME = 'indra-ocr-v1'

/** Reads a response body, reporting how much of it has arrived. */
async function readBody(
  response: Response,
  onProgress?: (progress: number) => void,
): Promise<Uint8Array> {
  const total = Number(response.headers.get('content-length') ?? 0)
  if (!response.body || !total || !onProgress) {
    return new Uint8Array(await response.arrayBuffer())
  }

  const reader = response.body.getReader()
  const out = new Uint8Array(total)
  let offset = 0
  for (;;) {
    const {done, value} = await reader.read()
    if (done) break
    const room = Math.min(value.length, total - offset)
    out.set(value.subarray(0, room), offset)
    offset += room
    onProgress(Math.min(1, offset / total))
  }
  return offset === total ? out : out.subarray(0, offset)
}

async function loadModel(
  name: string,
  onProgress?: (progress: number) => void,
): Promise<OcrModelFile> {
  const url = OCR_MODEL_URL + name
  let cache: Cache | undefined
  try {
    cache = await caches.open(CACHE_NAME)
  } catch {
    // No Cache API (private mode, older browser): download every time.
  }

  const cached = await cache?.match(url)
  if (cached) {
    onProgress?.(1)
    return {name, bytes: new Uint8Array(await cached.arrayBuffer())}
  }

  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Could not download the OCR model (${response.status})`)
  }
  const bytes = await readBody(response, onProgress)
  void cache?.put(url, new Response(bytes as BodyInit))
  return {name, bytes}
}

async function createSession(model: OcrModelFile): Promise<OcrSession> {
  if (!model.bytes) {
    throw new Error(`The OCR model file ${model.name} was not downloaded`)
  }
  const session = await ort.InferenceSession.create(model.bytes, {
    executionProviders: ['wasm'],
  })

  return {
    inputNames: session.inputNames,
    outputNames: session.outputNames,
    async run(feeds) {
      const input: Record<string, ort.Tensor> = {}
      for (const [name, tensor] of Object.entries(feeds)) {
        input[name] = new ort.Tensor(
          tensor.type,
          tensor.data as Float32Array,
          tensor.dims,
        )
      }
      const output = await session.run(input)
      const result: Record<string, OcrTensor> = {}
      for (const [name, tensor] of Object.entries(output)) {
        result[name] = {
          type: tensor.type as OcrTensor['type'],
          data: tensor.data as OcrTensor['data'],
          dims: tensor.dims as number[],
        }
      }
      return result
    },
  }
}

let pipelinePromise: Promise<OcrPipeline> | null = null

function getPipeline(
  onProgress?: (progress: OcrProgress) => void,
): Promise<OcrPipeline> {
  pipelinePromise ??= OcrPipeline.load(
    loadModel,
    createSession,
    onProgress,
  ).catch(error => {
    // A failed download or load must not poison the next attempt.
    pipelinePromise = null
    throw error
  })
  return pipelinePromise
}

/** Reads the text of an RGBA image. */
export async function readImageText(
  data: Uint8Array,
  width: number,
  height: number,
  onProgress?: (progress: OcrProgress) => void,
): Promise<string> {
  const pipeline = await getPipeline(onProgress)
  onProgress?.({stage: 'recognize'})
  return pipeline.readText(rgbaToGray(data, width, height))
}
