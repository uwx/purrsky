/** @jest-environment jsdom */

import {act} from 'react'
import {RichText} from '@bsky/sdk/richtext'
import {createRoot} from 'react-dom/client'

import {TextInput} from '../TextInput.web'

jest.mock('react-native', () => jest.requireActual('react-native-web'))
jest.mock('expo-localization', () => ({getLocales: () => []}))
jest.mock('react-native-reanimated', () => {
  const {View} = jest.requireActual('react-native-web')
  return {__esModule: true, default: {View}, FadeIn: {}, FadeOut: {}}
})
jest.mock('#/state/preferences/moderation-opts', () => ({
  useModerationOpts: () => undefined,
}))
jest.mock('#/state/queries/actor-autocomplete', () => ({
  useActorAutocompleteFn: () => () => Promise.resolve([]),
}))
jest.mock('#/state/queries', () => ({
  STALE: {
    SECONDS: {FIFTEEN: 15000, THIRTY: 30000},
    MINUTES: {ONE: 60000, THREE: 180000, FIVE: 300000},
    HOURS: {ONE: 3600000},
    INFINITY: Infinity,
  },
  GCTIME: {INFINITY: Infinity},
}))
jest.mock('#/lib/media/manip', () => ({downloadAndResize: jest.fn()}))
jest.mock('#/lib/media/util', () => ({
  blobToDataUri: () => Promise.resolve(''),
  isUriImage: () => false,
}))
jest.mock('#/lib/media/original-image', () => ({
  getDownloadImageUri: () => Promise.resolve(''),
  resolveOriginalImageUri: () => Promise.resolve(''),
}))
jest.mock('#/features/bluemoji/queries', () => ({
  fetchBluemojiSuggestions: () => Promise.resolve([]),
}))
jest.mock('#/features/bluemoji/useComposerItems', () => ({
  useComposerBluemojiItems: () => new Map(),
}))
jest.mock('#/features/bluemoji/InlineBluemoji', () => ({
  InlineBluemoji: () => null,
}))
jest.mock('#/components/Portal', () => ({
  Portal: ({children}: {children: React.ReactNode}) => children,
}))
jest.mock('#/components/Autocomplete', () => ({
  Autocomplete: () => null,
  useAutocomplete: () => ({items: []}),
}))
jest.mock('#/components/Autocomplete/useAutocomplete/useEmojiSearch', () => ({
  useEmojiSearch: () => ({}),
}))
jest.mock('../web/Autocomplete', () => ({
  createSuggestion: () => ({}),
}))
jest.mock('#/components/Typography', () => ({
  Text: ({children}: {children: React.ReactNode}) => children,
}))
jest.mock('#/lib/hooks/useColorSchemeStyle', () => ({
  useColorSchemeStyle: () => 'ProseMirror-light',
}))
jest.mock('#/lib/emojiFont', () => ({
  loadEmojiFont: () => Promise.resolve(),
  setEmojiFont: () => {},
}))
jest.mock('#/features/tiles/detect', () => ({
  takeTileUri: () => ({uri: '', text: ''}),
}))
jest.mock('#/alf', () => ({
  atoms: new Proxy({}, {get: (_, name) => ({[name]: true})}),
  tokens: jest.requireActual('#/alf/tokens'),
  platform: (styles: Record<string, unknown>) =>
    styles.default ?? styles.ios ?? styles.android ?? styles.web,
  web: (styles: unknown) => styles,
  native: (styles: unknown) => styles,
  ios: (styles: unknown) => styles,
  android: (styles: unknown) => styles,
  useTheme: () => ({
    atoms: new Proxy({}, {get: () => ({color: '#000'})}),
    palette: new Proxy({primary_500: '#00f'}, {get: () => '#00f'}),
    colorScheme: 'light',
  }),
  useAlf: () => ({
    theme: {
      atoms: new Proxy({}, {get: () => ({color: '#000'})}),
      palette: new Proxy({primary_500: '#00f'}, {get: () => '#00f'}),
    },
    fonts: {family: 'system', scaleMultiplier: 1},
  }),
}))
jest.mock('#/alf/typography', () => ({
  normalizeTextStyles: (style: unknown) =>
    Object.assign({}, ...[style].flat(Infinity)),
}))

const noop = () => {}

function richtextOf(text: string) {
  const richtext = new RichText({text})
  richtext.detectFacetsWithoutResolution()
  return richtext
}

function render(text: string) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const renderText = (nextText: string) => {
    act(() =>
      root.render(
        <TextInput
          ref={null}
          richtext={richtextOf(nextText)}
          webForceMinHeight={false}
          hasRightPadding={false}
          isActive
          setRichText={noop}
          onPressPublish={noop}
          onNewLink={noop}
          onError={noop}
          onFocus={noop}
          onPhotoPasted={noop}
          canAddPost={false}
          canMovePostUp={false}
          canMovePostDown={false}
          onBackspaceEmpty={() => false}
          onAddPost={noop}
          onFocusPost={noop}
          onMovePost={noop}
          accessibilityLabel="Post text"
          accessibilityHint=""
        />,
      ),
    )
  }
  renderText(text)
  return {
    container,
    rerender: renderText,
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

it('replaces the editor text when composer richtext changes externally', () => {
  const screen = render('first paragraph and some more words')
  const editor = screen.container.querySelector('.ProseMirror')
  expect(editor?.textContent).toBe('first paragraph and some more words')

  screen.rerender('first paragraph')
  expect(editor?.textContent).toBe('first paragraph')

  screen.unmount()
})
