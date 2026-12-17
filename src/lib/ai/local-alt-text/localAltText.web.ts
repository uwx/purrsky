import {loadModelImage} from './image'
import {buildLocalAltTextPrompt} from './prompt'
import {finalizeLocalAltText, type GenerateLocalAltTextOptions} from './shared'
import {requestWorker} from './workerClient'

/**
 * Generates alt text in a worker. The image is decoded on the main thread and
 * handed over as raw RGBA, so the worker never touches the network for it.
 */
export async function generateLocalAltText({
  uri,
  width,
  height,
  languages,
  onProgress,
}: GenerateLocalAltTextOptions): Promise<string> {
  const image = await loadModelImage(uri, width, height)

  const text = await requestWorker(
    {
      type: 'generate',
      prompt: buildLocalAltTextPrompt(languages),
      width: image.width,
      height: image.height,
      data: image.data,
    },
    {transfer: [image.data.buffer], onProgress},
  )

  return finalizeLocalAltText(text)
}
