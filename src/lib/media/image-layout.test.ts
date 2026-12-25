import {shouldUseExpandedImageLayout} from './image-layout'

describe('shouldUseExpandedImageLayout', () => {
  it('expands a multi-image gallery regardless of the feature flag', () => {
    expect(
      shouldUseExpandedImageLayout({
        imageCount: 2,
        isGallery: true,
        galleryEnabled: false,
      }),
    ).toBe(true)
  })

  it('does not expand a single-image gallery', () => {
    expect(
      shouldUseExpandedImageLayout({
        imageCount: 1,
        isGallery: true,
        galleryEnabled: true,
      }),
    ).toBe(false)
  })

  it('follows the feature flag for legacy images embeds', () => {
    expect(
      shouldUseExpandedImageLayout({
        imageCount: 4,
        isGallery: false,
        galleryEnabled: false,
      }),
    ).toBe(false)
    expect(
      shouldUseExpandedImageLayout({
        imageCount: 4,
        isGallery: false,
        galleryEnabled: true,
      }),
    ).toBe(true)
  })
})
