/**
 * OCR of a composer image on native: the Indra OCR models run through
 * onnxruntime-react-native, cached in the app's file system.
 */

import {
  cacheDirectory,
  createDownloadResumable,
  EncodingType,
  getInfoAsync,
  makeDirectoryAsync,
  readAsStringAsync,
} from 'expo-file-system/legacy'
import {type Tensor} from 'onnxruntime-react-native'

import {base64ToBytes, loadModelImage} from '#/lib/ai/local-alt-text/image'
import {rgbaToGray} from './image'
import {OCR_MODEL_URL, OcrPipeline} from './pipeline'
import {
  type OcrModelFile,
  type OcrProgress,
  type OcrSession,
  type OcrTensor,
} from './types'

/** Longest edge decoded for OCR. The detector reads at most this. */
const MAX_EDGE = 1024

const MODEL_DIR = `${cacheDirectory ?? ''}indra-ocr/`

async function loadModel(
  name: string,
  onProgress?: (progress: number) => void,
): Promise<OcrModelFile> {
  await makeDirectoryAsync(MODEL_DIR, {intermediates: true})
  const path = MODEL_DIR + name
  const info = await getInfoAsync(path)

  if (!info.exists) {
    const download = createDownloadResumable(
      OCR_MODEL_URL + name,
      path,
      {},
      ({totalBytesWritten, totalBytesExpectedToWrite}) => {
        if (totalBytesExpectedToWrite > 0) {
          onProgress?.(totalBytesWritten / totalBytesExpectedToWrite)
        }
      },
    )
    const result = await download.downloadAsync()
    if (!result) throw new Error('Could not download the OCR model')
  } else {
    onProgress?.(1)
  }

  // The metadata is parsed from memory; the weights are handed to ONNX Runtime
  // as a file path, so they never have to cross the bridge.
  if (name !== 'meta.json') return {name, path}

  const base64 = await readAsStringAsync(path, {encoding: EncodingType.Base64})
  return {name, path, bytes: base64ToBytes(base64)}
}

async function createSession(model: OcrModelFile): Promise<OcrSession> {
  /*
   * Imported lazily: the package backs onto a native module that only exists
   * after a native rebuild, and importing it eagerly would break the composer
   * for anyone still on an older dev client.
   */
  const ort = await import('onnxruntime-react-native')
  const options = {executionProviders: ['cpu'] as const}
  const session = model.path
    ? await ort.InferenceSession.create(model.path, options)
    : model.bytes
      ? await ort.InferenceSession.create(model.bytes, options)
      : null
  if (!session) throw new Error(`The OCR model file ${model.name} is missing`)

  return {
    inputNames: session.inputNames,
    outputNames: session.outputNames,
    async run(feeds) {
      const input: Record<string, Tensor> = {}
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

/*
 * One reading at a time: the sessions are shared and not reentrant.
 */
let queue: Promise<unknown> = Promise.resolve()

export async function ocrAltText({
  uri,
  width,
  height,
  onProgress,
}: {
  uri: string
  width: number
  height: number
  onProgress?: (progress: OcrProgress) => void
}): Promise<string> {
  const task = async () => {
    onProgress?.({stage: 'load'})
    pipelinePromise ??= OcrPipeline.load(
      loadModel,
      createSession,
      onProgress,
    ).catch(error => {
      // A failed download or load must not poison the next attempt.
      pipelinePromise = null
      throw error
    })
    const pipeline = await pipelinePromise

    const image = await loadModelImage(uri, width, height, MAX_EDGE)
    onProgress?.({stage: 'recognize'})
    return pipeline.readText(rgbaToGray(image.data, image.width, image.height))
  }

  const result = queue.then(task, task)
  queue = result.then(
    () => {},
    () => {},
  )
  return result
}
