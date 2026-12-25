import {SaveFormat} from 'expo-image-manipulator'

import {moveIfNecessary} from '#/lib/media/image/cache'
import {renderImage} from '#/lib/media/image-manipulator'
import {type ImageMeta, type ImageTransformation} from '#/state/gallery'

type CropRegion = NonNullable<ImageTransformation['crop']>

/**
 * Crops several regions out of one image, as PNGs. Regions are rendered one at
 * a time so only one full-resolution decode is live.
 */
export async function cropRegions(
  source: ImageMeta,
  regions: CropRegion[],
): Promise<ImageMeta[]> {
  const results: ImageMeta[] = []
  for (const region of regions) {
    const result = await renderImage(
      source.path,
      context => context.crop(region),
      {format: SaveFormat.PNG},
    )
    results.push({
      path: await moveIfNecessary(result.uri),
      width: result.width,
      height: result.height,
      mime: 'image/png',
    })
  }
  return results
}
