import {decode} from '#/lib/media/image/compressToFit.web'
import {resolveOriginalImageUri} from '#/lib/media/original-image'
import {type ImageMeta, type ImageTransformation} from '#/state/gallery'

type CropRegion = NonNullable<ImageTransformation['crop']>

/**
 * Crops several regions out of one image, as PNGs.
 *
 * expo-image-manipulator draws the whole image onto a canvas before cropping.
 * Browsers silently leave a canvas empty when it's over their size limit, so
 * crops of a very large image come out blank. Here only the regions are drawn.
 *
 * The regions aren't passed to `createImageBitmap`, because Chromium picks them
 * before applying the EXIF orientation.
 */
export async function cropRegions(
  source: ImageMeta,
  regions: CropRegion[],
): Promise<ImageMeta[]> {
  const image = await decode({
    ...source,
    path: await resolveOriginalImageUri(source.path),
  })
  const results: ImageMeta[] = []
  try {
    for (const region of regions) {
      results.push(await cropRegion(image, region))
    }
  } catch (e) {
    for (const result of results) URL.revokeObjectURL(result.path)
    throw e
  } finally {
    image.close()
  }
  return results
}

async function cropRegion(
  image: ImageBitmap,
  region: CropRegion,
): Promise<ImageMeta> {
  // Crops dragged by hand have fractional edges, which would blur the result.
  const left = Math.round(region.originX)
  const top = Math.round(region.originY)
  const right = Math.min(Math.round(region.originX + region.width), image.width)
  const bottom = Math.min(
    Math.round(region.originY + region.height),
    image.height,
  )
  const width = right - left
  const height = bottom - top

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  try {
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Could not create a canvas')
    }
    context.drawImage(image, -left, -top)

    const png = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, 'image/png'),
    )
    if (!png) {
      throw new Error('Could not encode the image')
    }
    return {path: URL.createObjectURL(png), width, height, mime: 'image/png'}
  } finally {
    // Safari keeps a canvas's pixels until it's shrunk or garbage collected.
    canvas.width = 0
    canvas.height = 0
  }
}
