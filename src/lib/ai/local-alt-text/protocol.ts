/** Protocol shared by the web worker and its client. No runtime imports. */

import {type OnDeviceProgress, type OnDeviceStage} from '../onDeviceProgress'

/** What an on-device engine is doing right now. */
export type LocalAltTextStage = OnDeviceStage

export type LocalAltTextProgress = OnDeviceProgress

export type WorkerGenerateRequest = {
  id: number
  type: 'generate'
  prompt: string
  width: number
  height: number
  /** RGBA pixels, transferred. */
  data: Uint8Array
}

export type WorkerOcrRequest = {
  id: number
  type: 'ocr'
  width: number
  height: number
  /** RGBA pixels, transferred. */
  data: Uint8Array
}

export type WorkerRequest = WorkerGenerateRequest | WorkerOcrRequest

/** A request before the client assigns it an id. */
export type WorkerRequestPayload =
  Omit<WorkerGenerateRequest, 'id'> | Omit<WorkerOcrRequest, 'id'>

export type WorkerResponse =
  | {id: number; type: 'progress'; stage: LocalAltTextStage; progress?: number}
  | {id: number; type: 'result'; text: string}
  | {id: number; type: 'error'; message: string}
