import {type ImageResult, SaveFormat} from 'expo-image-manipulator'

import {renderImage} from '#/lib/media/image-manipulator'
import {type ImageMeta} from '#/state/gallery'

/**
 * Renders the image as a PNG with its long side at `longSide` (never
 * upscaling), including the encoded bytes as base64.
 */
export function renderPng(
  source: ImageMeta,
  longSide: number,
): Promise<ImageResult> {
  const scale = Math.min(1, longSide / Math.max(source.width, source.height))
  const width = Math.max(1, Math.floor(source.width * scale))
  const height = Math.max(1, Math.floor(source.height * scale))
  return renderImage(source.path, context => context.resize({width, height}), {
    compress: 1,
    format: SaveFormat.PNG,
    base64: true,
  })
}
