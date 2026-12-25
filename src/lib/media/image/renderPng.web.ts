import {type ImageResult} from 'expo-image-manipulator'

import {decode, draw, releaseCanvas} from '#/lib/media/image/compressToFit.web'
import {resolveOriginalImageUri} from '#/lib/media/original-image'
import {blobToDataUri} from '#/lib/media/util'
import {type ImageMeta} from '#/state/gallery'

/**
 * Renders the image as a PNG with its long side at `longSide` (never
 * upscaling), including the encoded bytes as base64.
 *
 * expo-image-manipulator draws the whole image onto a canvas before resizing.
 * Browsers silently leave a canvas empty when it's over their size limit, so a
 * very large image comes out blank. Here it's drawn already scaled down.
 */
export async function renderPng(
  source: ImageMeta,
  longSide: number,
): Promise<ImageResult> {
  const image = await decode({
    ...source,
    path: await resolveOriginalImageUri(source.path),
  })
  let canvas: HTMLCanvasElement
  try {
    canvas = draw(image, longSide)
  } finally {
    image.close()
  }

  try {
    const {width, height} = canvas
    const png = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, 'image/png'),
    )
    if (!png) {
      throw new Error('Could not encode the image')
    }
    const dataUri = await blobToDataUri(png)
    return {
      uri: URL.createObjectURL(png),
      width,
      height,
      base64: dataUri.slice(dataUri.indexOf(',') + 1),
    }
  } finally {
    releaseCanvas(canvas)
  }
}
