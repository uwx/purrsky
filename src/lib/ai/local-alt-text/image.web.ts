import {decode, draw, releaseCanvas} from '#/lib/media/image/compressToFit.web'
import {resolveOriginalImageUri} from '#/lib/media/original-image'
import {MODEL_IMAGE_MAX_EDGE, type ModelImage} from './protocol'

/**
 * Draws the composer image at no more than `maxEdge` on its long edge and reads
 * it back as RGBA for the model.
 *
 * expo-image-manipulator draws the whole image onto a canvas before resizing.
 * Browsers silently leave a canvas empty when it's over their size limit, so
 * the model would be shown a black image. Here it's drawn already scaled down.
 */
export async function loadModelImage(
  uri: string,
  width: number,
  height: number,
  maxEdge = MODEL_IMAGE_MAX_EDGE,
): Promise<ModelImage> {
  const image = await decode({
    path: await resolveOriginalImageUri(uri),
    width,
    height,
  })
  let canvas: HTMLCanvasElement
  try {
    // The models ignore alpha, so transparent areas need a color.
    canvas = draw(image, maxEdge, '#ffffff')
  } finally {
    image.close()
  }

  try {
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Could not read the image')
    }
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
    return {
      data: new Uint8Array(pixels.data.buffer),
      width: pixels.width,
      height: pixels.height,
    }
  } finally {
    releaseCanvas(canvas)
  }
}
