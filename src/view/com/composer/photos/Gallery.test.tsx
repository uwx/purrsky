import {View} from 'react-native'
import {fireEvent, render, screen, waitFor} from '@testing-library/react-native'

import {type ComposerImage, splitWideImage} from '#/state/gallery'
import * as Toast from '#/components/Toast'
import {Gallery} from './Gallery'

jest.mock('@lingui/react', () => ({
  useLingui: () => ({
    _: (value: string | {message: string}) =>
      typeof value === 'string' ? value : value.message,
  }),
  Trans: ({
    message,
    children,
  }: {
    message?: string
    children?: React.ReactNode
  }) => message ?? children ?? null,
}))
jest.mock('@lingui/react/macro', () => ({
  Trans: ({children}: {children?: React.ReactNode}) => children ?? null,
  useLingui: () => ({
    t: (value: string | {message: string}) =>
      typeof value === 'string' ? value : value.message,
  }),
}))
jest.mock('#/lib/hooks/useWebMediaQueries', () => ({
  useWebMediaQueries: () => ({isMobile: false}),
}))
jest.mock('#/lib/shapes', () => ({getShapeStyle: () => ({})}))
jest.mock('#/lib/styles', () => ({colors: {white: '#fff'}}))
jest.mock('#/logger', () => ({logger: {error: jest.fn()}}))
jest.mock('#/state/gallery', () => ({
  cropImage: jest.fn(),
  splitWideImage: jest.fn(),
}))
jest.mock('#/state/preferences/enable-square-buttons', () => ({
  useEnableSquareButtons: () => false,
}))
jest.mock('../state/composer', () => ({MAX_GALLERY_IMAGES: 10}))
jest.mock('#/alf', () => ({
  atoms: new Proxy({}, {get: () => ({})}),
  tokens: {borderRadius: {md: 8, sm: 4}},
  useTheme: () => ({
    palette: new Proxy({}, {get: () => '#fff'}),
    atoms: new Proxy({}, {get: () => ({})}),
  }),
}))
jest.mock('#/components/Admonition', () => ({Admonition: () => null}))
jest.mock('#/components/Dialog', () => ({
  useDialogControl: () => ({open: jest.fn(), close: jest.fn()}),
}))
jest.mock('#/components/MediaInsetBorder', () => ({
  MediaInsetBorder: () => null,
}))
jest.mock('#/components/icons/Check', () => ({
  Check_Stroke2_Corner0_Rounded: () => null,
}))
jest.mock('#/components/icons/Pencil', () => ({
  Pencil_Stroke2_Corner0_Rounded: () => null,
}))
jest.mock('#/components/icons/Plus', () => ({
  PlusLarge_Stroke2_Corner0_Rounded: () => null,
}))
jest.mock('#/components/icons/Split', () => ({
  Split2x1_Stroke2_Corner0_Rounded: () => null,
}))
jest.mock('#/components/icons/Times', () => ({
  TimesLarge_Stroke2_Corner0_Rounded: () => null,
}))
jest.mock('#/components/Typography', () => ({Text: () => null}))
jest.mock('#/components/Toast', () => ({show: jest.fn()}))
jest.mock('#/analytics', () => ({useAnalytics: () => ({metric: jest.fn()})}))
jest.mock('#/env', () => ({IS_IOS: false, IS_NATIVE: false}))
jest.mock('../altTextResolver', () => ({
  imageAltTextKey: (id: string) => id,
  useRegisterAltTextEditor: jest.fn(),
}))
jest.mock('./EditImageDialog', () => ({EditImageDialog: () => null}))
jest.mock('./ImageAltTextDialog', () => ({ImageAltTextDialog: () => null}))
jest.mock('expo-image', () => ({Image: () => null}))

const mockedSplitWideImage = splitWideImage as jest.Mock
const mockedToastShow = Toast.show as jest.Mock

function image(id: string, width: number, height: number): ComposerImage {
  return {
    alt: '',
    source: {
      id,
      path: `file:///test/${id}.jpg`,
      width,
      height,
      mime: 'image/jpeg',
    },
  }
}

async function renderGallery(images: ComposerImage[], dispatch = jest.fn()) {
  const result = render(
    <Gallery images={images} dispatch={dispatch} languages={['en']} />,
  )
  const root = result.UNSAFE_getAllByType(View)[0]
  fireEvent(root, 'layout', {
    nativeEvent: {layout: {width: 400, height: 400}},
  })
  await screen.findByTestId('selectedPhotosView')
  return {dispatch}
}

beforeEach(() => {
  mockedSplitWideImage.mockReset()
  mockedToastShow.mockReset()
})

it('offers the split action only for a very wide image', async () => {
  await renderGallery([image('wide', 3000, 1000)])
  expect(screen.getByTestId('splitPhotoButton')).toBeTruthy()
})

it('hides the split action for an ordinary landscape image', async () => {
  await renderGallery([image('normal', 1600, 900)])
  expect(screen.queryByTestId('splitPhotoButton')).toBeNull()
})

it('splits a wide image and dispatches the pieces', async () => {
  const wide = image('wide', 3000, 1000)
  const pieces = [
    {...image('piece-1', 1500, 1000), carousel: true as const},
    {...image('piece-2', 1500, 1000), carousel: true as const},
  ]
  mockedSplitWideImage.mockResolvedValueOnce(pieces)
  const {dispatch} = await renderGallery([wide])

  fireEvent.press(screen.getByTestId('splitPhotoButton'))

  await waitFor(() => {
    expect(mockedSplitWideImage).toHaveBeenCalledWith(wide)
  })
  expect(dispatch).toHaveBeenCalledWith({
    type: 'embed_split_image',
    image: wide,
    pieces,
  })
})

it('warns instead of splitting when the gallery cap leaves no room', async () => {
  const images = Array.from({length: 10}, (_, i) =>
    image(`photo-${i}`, i === 0 ? 3000 : 100, i === 0 ? 1000 : 100),
  )
  const {dispatch} = await renderGallery(images)

  fireEvent.press(screen.getAllByTestId('splitPhotoButton')[0])

  await waitFor(() => {
    expect(mockedToastShow).toHaveBeenCalled()
  })
  expect(mockedSplitWideImage).not.toHaveBeenCalled()
  expect(dispatch).not.toHaveBeenCalled()
})
