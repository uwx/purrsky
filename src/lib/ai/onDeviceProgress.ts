/** Progress of an on-device model, shared by alt text generation, OCR and the worker protocol. */

export type OnDeviceStage = 'download' | 'load' | 'generate' | 'recognize'

export type OnDeviceProgress = {
  stage: OnDeviceStage
  /** Download progress in `[0, 1]`. Only meaningful while `stage` is `download`. */
  progress?: number
}
