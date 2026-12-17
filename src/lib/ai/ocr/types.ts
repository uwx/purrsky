/** Shared types for the Indra OCR port. No runtime imports. */

import {type OnDeviceProgress} from '../onDeviceProgress'

/**
 * A dense tensor in the shape ONNX Runtime accepts. The web and native
 * runtimes wrap this in their own `Tensor` class.
 */
export type OcrTensor = {
  type: 'float32' | 'int64' | 'bool'
  data: Float32Array | BigInt64Array | Uint8Array
  dims: number[]
}

/** The subset of an ONNX Runtime inference session the OCR pipeline uses. */
export type OcrSession = {
  inputNames: readonly string[]
  outputNames: readonly string[]
  run(feeds: Record<string, OcrTensor>): Promise<Record<string, OcrTensor>>
}

/** A model file, downloaded and possibly also on disk (native). */
export type OcrModelFile = {
  name: string
  /** The file's bytes, when the platform keeps them in memory. */
  bytes?: Uint8Array
  /** Local path of the same bytes, when the platform keeps one. */
  path?: string
}

export type OcrSessionFactory = (model: OcrModelFile) => Promise<OcrSession>

/**
 * Downloads one model file. `onProgress` gets the download fraction in
 * `[0, 1]` when the platform can report it.
 */
export type OcrModelLoader = (
  name: string,
  onProgress?: (progress: number) => void,
) => Promise<OcrModelFile>

/** What the OCR engine is doing right now. OCR only reports `download`, `load` and `recognize`. */
export type OcrProgress = OnDeviceProgress

/** An 8-bit grayscale image, row-major, one byte per pixel. */
export type GrayImage = {
  data: Uint8Array
  width: number
  height: number
}

/** `[x0, y0, x1, y1]` in page pixels. */
export type OcrBox = [number, number, number, number]

/** One recognized line, in reading order. */
export type OcrLine = {
  text: string
  /** Mean CTC peak probability of the kept characters, in `[0, 1]`. */
  confidence: number
  box: OcrBox
}
