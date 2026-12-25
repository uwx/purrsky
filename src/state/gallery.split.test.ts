import {moveIfNecessary} from '#/lib/media/image/cache'
import {renderImage} from '#/lib/media/image-manipulator'
import {
  type ComposerImage,
  type ImageMeta,
  type ImageSource,
  manipulateImage,
  resetImageManipulation,
  splitWideImage,
} from './gallery'

let mockId = 0

jest.mock('expo-file-system', () => ({
  Directory: class {},
  File: class {},
  Paths: {cache: ''},
}))
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: {JPEG: 'jpeg', PNG: 'png'},
}))
jest.mock('nanoid/non-secure', () => ({nanoid: () => `id-${++mockId}`}))
jest.mock('#/env', () => ({IS_NATIVE: false, IS_WEB: true}))
jest.mock('#/lib/media/image-manipulator', () => ({renderImage: jest.fn()}))
jest.mock('#/lib/media/image/cache', () => ({
  getImageCacheDirectory: jest.fn(),
  moveIfNecessary: jest.fn(),
}))
jest.mock('#/lib/media/manip', () => ({getImageDim: jest.fn()}))
jest.mock('#/lib/media/picker', () => ({openCropper: jest.fn()}))
jest.mock('#/logger', () => ({logger: {error: jest.fn(), warn: jest.fn()}}))

const mockedRenderImage = renderImage as jest.MockedFunction<typeof renderImage>
const mockedMoveIfNecessary = moveIfNecessary as jest.MockedFunction<
  typeof moveIfNecessary
>

const defaultSource: ImageSource = {
  id: 'source',
  path: 'file:///test/wide.jpg',
  width: 3000,
  height: 1000,
  mime: 'image/jpeg',
}

function image({
  alt = 'wide image',
  source = defaultSource,
  carousel,
  transformed,
}: {
  alt?: string
  source?: ImageSource
  carousel?: true
  transformed?: ImageMeta
} = {}): ComposerImage {
  const base = {
    alt,
    source,
    ...(carousel ? {carousel: true as const} : {}),
  }
  return transformed ? {...base, transformed} : base
}

beforeEach(() => {
  mockId = 0
  mockedRenderImage.mockReset()
  mockedMoveIfNecessary.mockReset()
  mockedMoveIfNecessary.mockImplementation((uri: string) =>
    Promise.resolve(uri.replace('/out/', '/moved/')),
  )
})

describe('splitWideImage', () => {
  it('crops into sequential PNG pieces, even when the source claims to be a JPEG', async () => {
    mockedRenderImage
      .mockResolvedValueOnce({
        uri: 'file:///out/1',
        width: 1500,
        height: 1000,
      })
      .mockResolvedValueOnce({
        uri: 'file:///out/2',
        width: 1500,
        height: 1000,
      })

    const pieces = await splitWideImage(image())

    expect(mockedRenderImage).toHaveBeenCalledTimes(2)
    expect(mockedRenderImage).toHaveBeenNthCalledWith(
      1,
      'file:///test/wide.jpg',
      expect.any(Function),
      {format: 'png'},
    )
    expect(mockedRenderImage).toHaveBeenNthCalledWith(
      2,
      'file:///test/wide.jpg',
      expect.any(Function),
      {format: 'png'},
    )

    const firstCrop = jest.fn()
    const firstManipulate = mockedRenderImage.mock.calls[0][1]
    if (!firstManipulate) throw new Error('Missing first manipulation')
    firstManipulate({crop: firstCrop} as never)
    expect(firstCrop).toHaveBeenCalledWith({
      originX: 0,
      originY: 0,
      width: 1500,
      height: 1000,
    })

    const secondCrop = jest.fn()
    const secondManipulate = mockedRenderImage.mock.calls[1][1]
    if (!secondManipulate) throw new Error('Missing second manipulation')
    secondManipulate({crop: secondCrop} as never)
    expect(secondCrop).toHaveBeenCalledWith({
      originX: 1500,
      originY: 0,
      width: 1500,
      height: 1000,
    })

    expect(pieces).toEqual([
      {
        alt: 'wide image',
        carousel: true,
        source: {
          id: 'id-1',
          path: 'file:///moved/1',
          width: 1500,
          height: 1000,
          mime: 'image/png',
        },
      },
      {
        alt: '',
        carousel: true,
        source: {
          id: 'id-2',
          path: 'file:///moved/2',
          width: 1500,
          height: 1000,
          mime: 'image/png',
        },
      },
    ])
    expect(pieces[0]).not.toHaveProperty('localRefPath')
    expect(pieces[0]).not.toHaveProperty('transformed')
  })

  it('crops the transformed image', async () => {
    mockedRenderImage.mockResolvedValue({
      uri: 'file:///out/1',
      width: 1333,
      height: 1000,
    })

    const transformed = {
      path: 'file:///test/cropped.png',
      width: 2000,
      height: 1000,
      mime: 'image/png',
    }
    const pieces = await splitWideImage(
      image({
        transformed,
      }),
    )

    expect(mockedRenderImage).toHaveBeenCalledWith(
      'file:///test/cropped.png',
      expect.any(Function),
      {format: 'png'},
    )
    expect(pieces).toHaveLength(2)
    expect(pieces[0].source.mime).toBe('image/png')
    expect(pieces[0].source.path).toBe('file:///moved/1')
  })

  it('returns the original image when it is not wide enough', async () => {
    const img = image({
      source: {
        id: 'source',
        path: 'file:///test/ordinary.jpg',
        width: 1600,
        height: 900,
        mime: 'image/jpeg',
      },
    })

    expect(await splitWideImage(img)).toEqual([img])
    expect(mockedRenderImage).not.toHaveBeenCalled()
  })

  it('propagates a manipulation error without returning partial pieces', async () => {
    mockedRenderImage
      .mockResolvedValueOnce({
        uri: 'file:///out/1',
        width: 1500,
        height: 1000,
      })
      .mockRejectedValueOnce(new Error('decode failed'))

    await expect(splitWideImage(image())).rejects.toThrow('decode failed')
  })
})

describe('carousel marker preservation', () => {
  it('keeps the marker through manipulation and reset', async () => {
    mockedRenderImage.mockResolvedValueOnce({
      uri: 'file:///out/cropped',
      width: 500,
      height: 500,
    })
    const marked = image({carousel: true})

    const manipulated = await manipulateImage(marked, {
      crop: {originX: 0, originY: 0, width: 500, height: 500},
    })

    expect(manipulated.carousel).toBe(true)
    expect(resetImageManipulation(manipulated).carousel).toBe(true)
  })
})
