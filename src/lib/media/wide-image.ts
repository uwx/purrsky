import {MAX_GALLERY_ASPECT_RATIO} from './image-aspect'

/** Minimum aspect ratio at which the composer offers to split an image. */
export const WIDE_IMAGE_MIN_ASPECT_RATIO = 2

export type WideImageSplit = {
  count: number
  rects: {
    originX: number
    originY: number
    width: number
    height: number
  }[]
}

/**
 * Crops a very wide image into equal-height columns no wider than the gallery
 * landscape limit. Returns null for images that are not at least 2:1.
 */
export function getWideImageSplit({
  width,
  height,
}: {
  width: number
  height: number
}): WideImageSplit | null {
  if (width <= 0 || height <= 0) {
    return null
  }

  const aspectRatio = width / height
  if (aspectRatio < WIDE_IMAGE_MIN_ASPECT_RATIO) {
    return null
  }

  const count = Math.ceil(aspectRatio / MAX_GALLERY_ASPECT_RATIO)
  const rects = Array.from({length: count}, (_, index) => {
    const originX = Math.round((index * width) / count)
    const endX = Math.round(((index + 1) * width) / count)
    return {
      originX,
      originY: 0,
      width: endX - originX,
      height,
    }
  })

  return {count, rects}
}
