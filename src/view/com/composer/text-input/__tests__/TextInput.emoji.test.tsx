import {useState} from 'react'
import {RichText} from '@bsky/sdk/richtext'
import mockData from '@emoji-mart/data'
import {setupI18n} from '@lingui/core'
import {I18nProvider} from '@lingui/react'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {act, fireEvent, render, screen} from '@testing-library/react-native'

import {type BluemojiItem} from '#/features/bluemoji/util'
import {type ActiveAutocomplete} from '../mobile/Autocomplete'
import {TextInput} from '../TextInput'

/** What the input last asked the suggestion list to show. */
let mockActive: ActiveAutocomplete | null = null
const mockFetchBluemojiSuggestions = jest.fn()
const mockOnSelectBluemoji = jest.fn((item: BluemojiItem) => item.record.name)

jest.mock('#/alf', () => ({
  atoms:
    jest.requireActual<typeof import('@bsky.app/alf')>('@bsky.app/alf').atoms,
  flatten:
    jest.requireActual<typeof import('react-native')>('react-native').StyleSheet
      .flatten,
  applyFonts: jest.fn(),
  platform: (styles: Record<string, unknown>) =>
    styles.default ?? styles.ios ?? styles.android ?? styles.web,
  web: (styles: unknown) => styles,
  native: (styles: unknown) => styles,
  ios: (styles: unknown) => styles,
  android: (styles: unknown) => styles,
  utils: {alpha: (color: string) => color},
  useTheme: () => ({
    atoms: new Proxy({}, {get: () => ({})}),
    palette: {primary_500: '#00f'},
    colorScheme: 'light',
  }),
  useAlf: () => ({
    theme: {
      atoms: {
        text: {color: '#000'},
        text_link: {color: '#00f'},
        text_contrast_low: {color: '#777'},
      },
      palette: {primary_500: '#00f'},
    },
    fonts: {scaleMultiplier: 1, family: 'system'},
  }),
}))
jest.mock('#/lib/ThemeContext', () => ({
  useTheme: () => ({colorScheme: 'light'}),
}))
jest.mock('#/state/preferences/moderation-opts', () => ({
  useModerationOpts: () => undefined,
}))
jest.mock('#/features/bluemoji/useComposerItems', () => ({
  useComposerBluemojiItems: () => new Map(),
}))
jest.mock('#/features/bluemoji/queries', () => ({
  fetchBluemojiSuggestions: (...args: unknown[]) =>
    mockFetchBluemojiSuggestions(...args),
}))
jest.mock('#/lib/useGetEmojis', () => ({
  useGetEmojis: () => () => Promise.resolve(mockData),
}))
jest.mock('#/features/bluemoji/NativeComposerLayout', () => ({
  NativeComposerLayout: () => null,
}))
jest.mock('#/features/bluemoji/InlineBluemoji', () => ({
  InlineBluemoji: () => null,
}))
jest.mock('#/components/Composer/SyntaxText', () => ({
  SyntaxText: ({text}: {text: string}) =>
    jest
      .requireActual<typeof import('react')>('react')
      .createElement(
        jest.requireActual<typeof import('react-native')>('react-native').Text,
        null,
        text,
      ),
}))
jest.mock('../mobile/Autocomplete', () => ({
  Autocomplete: ({active}: {active: ActiveAutocomplete | null}) => {
    mockActive = active
    return null
  },
}))
jest.mock('expo-paste-input', () => ({
  TextInputWrapper:
    jest.requireActual<typeof import('react-native')>('react-native').View,
}))
jest.mock('#/lib/media/manip', () => ({downloadAndResize: jest.fn()}))
jest.mock('#/components/RichText', () => ({RichText: () => null}))

jest.unmock('multiformats/cid')

const blobcat = {
  did: 'did:plc:me',
  uri: 'at://did:plc:me/blue.moji.collection.item/blobcat',
  cid: 'bafyblobcat',
  record: {
    $type: 'blue.moji.collection.item',
    name: ':blobcat:',
    alt: 'A blue cat',
    createdAt: '2026-08-18T14:01:04.774Z',
    formats: {webp_128: {ref: 'bafkreiaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}},
  },
} as unknown as BluemojiItem

let currentText = ''

function Harness() {
  const [richtext, setRichText] = useState(() => new RichText({text: ''}))
  currentText = richtext.text
  return (
    <TextInput
      ref={null}
      richtext={richtext}
      bluemoji={{}}
      bluemojiRepo="did:plc:me"
      onSelectBluemoji={mockOnSelectBluemoji}
      setRichText={setRichText}
      webForceMinHeight={false}
      hasRightPadding={false}
      isActive
      placeholder="Post"
      onPhotoPasted={jest.fn()}
      onPressPublish={jest.fn()}
      onNewLink={jest.fn()}
      onError={jest.fn()}
      onFocus={jest.fn()}
      canAddPost={false}
      canMovePostUp={false}
      canMovePostDown={false}
      onBackspaceEmpty={() => false}
      onAddPost={jest.fn()}
      onFocusPost={jest.fn()}
      onMovePost={jest.fn()}
      accessibilityLabel="Post text"
      accessibilityHint=""
    />
  )
}

function getInput() {
  return screen.getByTestId('composerTextInput')
}

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0))
  })
}

/** Reports a change of the whole text, as the keyboard or a paste would. */
async function changeText(text: string) {
  await act(async () => {
    fireEvent.changeText(getInput(), text)
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  // Let the exact emoji lookup (and any re-entry) finish.
  for (let i = 0; i < 5; i++) await flush()
}

/** Types one character at a time onto the end of the text. */
async function type(text: string) {
  for (const char of text) {
    act(() => {
      fireEvent(getInput(), 'selectionChange', {
        nativeEvent: {
          selection: {start: currentText.length, end: currentText.length},
        },
      })
    })
    await changeText(currentText + char)
  }
}

function setup() {
  mockActive = null
  mockFetchBluemojiSuggestions.mockReset()
  mockFetchBluemojiSuggestions.mockResolvedValue([blobcat])
  mockOnSelectBluemoji.mockClear()
  mockOnSelectBluemoji.mockImplementation((item: BluemojiItem) =>
    item.record.name.replace('blobcat', 'blobcat'),
  )
  const client = new QueryClient({
    defaultOptions: {queries: {retry: false}},
  })
  render(
    <QueryClientProvider client={client}>
      <I18nProvider i18n={setupI18n({locale: 'en', messages: {en: {}}})}>
        <Harness />
      </I18nProvider>
    </QueryClientProvider>,
  )
}

describe('emoji shortcodes in the native composer input', () => {
  it.each(['hi :D', 'at :30', 'hi :)', 'Bonjour :'])(
    'does not open the list for "%s"',
    async text => {
      setup()
      await type(text)
      expect(mockActive).toBeNull()
      expect(currentText).toBe(text)
    },
  )

  it('opens the list for a shortcode query', async () => {
    setup()
    await type('hi :smi')
    expect(mockActive).toEqual({type: 'emoji', query: 'smi'})
  })

  it('still opens the list for a mention', async () => {
    setup()
    await type('hi @user')
    expect(mockActive).toEqual({type: 'profile', query: 'user'})
  })

  it('converts an exact unicode shortcode when the closing colon is typed', async () => {
    setup()
    await type(':smile:')
    expect(currentText).toBe('😄')
    expect(mockOnSelectBluemoji).not.toHaveBeenCalled()
  })

  it('registers an exact custom emoji when its closing colon is typed', async () => {
    setup()
    await type(':blobcat:')
    expect(mockOnSelectBluemoji).toHaveBeenCalledWith(blobcat)
    expect(currentText).toBe(':blobcat:')
  })

  it('uses the suffixed insertion name when the alias is taken', async () => {
    setup()
    mockOnSelectBluemoji.mockImplementation(() => ':blobcat-2:')
    await type(':blobcat:')
    expect(currentText).toBe(':blobcat-2:')
  })
})
