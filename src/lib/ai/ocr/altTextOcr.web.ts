/**
 * OCR of a composer image on web: the image is decoded here and the models run
 * in the shared on-device worker.
 */

import {loadModelImage} from '#/lib/ai/local-alt-text/image'
import {requestWorker} from '#/lib/ai/local-alt-text/workerClient'
import {type OcrProgress} from './types'

/** Longest edge decoded for OCR. The detector reads at most this. */
const OCR_MAX_EDGE = 1024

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
  const image = await loadModelImage(uri, width, height, OCR_MAX_EDGE)

  return requestWorker(
    {
      type: 'ocr',
      width: image.width,
      height: image.height,
      data: image.data,
    },
    {transfer: [image.data.buffer], onProgress},
  )
}
