/**
 * Whether an image embed should render as a carousel instead of a grid.
 * Gallery embeds are always carousels when they contain multiple images;
 * legacy `images` embeds follow the gallery feature flag.
 */
export function shouldUseExpandedImageLayout({
  imageCount,
  isGallery,
  galleryEnabled,
}: {
  imageCount: number
  isGallery: boolean
  galleryEnabled: boolean
}): boolean {
  return isGallery ? imageCount > 1 : galleryEnabled
}
