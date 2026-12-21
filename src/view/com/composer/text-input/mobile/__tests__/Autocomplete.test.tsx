import {describe, expect, it, jest} from '@jest/globals'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {fireEvent, render, screen} from '@testing-library/react-native'

import {
  type AutocompleteItem,
  type useAutocomplete,
} from '#/components/Autocomplete'
import {Autocomplete, type AutocompleteSelection} from '../Autocomplete'

const mockUseAutocomplete = jest.fn<typeof useAutocomplete>()
const mockFetchBluemojiSuggestions = jest.fn(
  (..._args: unknown[]): Promise<unknown[]> => Promise.resolve([]),
)

jest.mock('#/components/Autocomplete', () => ({
  useAutocomplete: (...args: Parameters<typeof useAutocomplete>) =>
    mockUseAutocomplete(...args),
}))
jest.mock('#/features/bluemoji/queries', () => ({
  fetchBluemojiSuggestions: (...args: unknown[]) =>
    mockFetchBluemojiSuggestions(...args),
}))
jest.mock('#/features/bluemoji/InlineBluemoji', () => ({
  InlineBluemoji: () =>
    jest
      .requireActual<typeof import('react')>('react')
      .createElement(
        jest.requireActual<typeof import('react-native')>('react-native').Text,
        null,
        'bluemoji',
      ),
}))
jest.mock('#/state/preferences/moderation-opts', () => ({
  useModerationOpts: () => undefined,
}))
jest.mock('#/state/queries', () => ({
  STALE: {MINUTES: {ONE: 60_000}},
}))
jest.mock('#/state/queries/util', () => ({
  createQueryKey: (root: string, args: unknown) => [root, args],
}))
jest.mock('react-native-reanimated', () => {
  const animation = {duration: () => animation}
  return {
    __esModule: true,
    default: {
      View: jest.requireActual<{View: unknown}>('react-native').View,
    },
    FadeInDown: animation,
    FadeOut: animation,
  }
})
jest.mock('#/alf', () => ({
  atoms: new Proxy({}, {get: () => ({})}),
  platform: () => undefined,
  useTheme: () => ({atoms: new Proxy({}, {get: () => ({})})}),
}))
jest.mock('#/components/Typography', () => ({
  Text: jest.requireActual<{Text: unknown}>('react-native').Text,
}))
jest.mock('#/components/ProfileBadges', () => ({ProfileBadges: () => null}))
jest.mock('#/view/com/util/UserAvatar', () => ({UserAvatar: () => null}))
jest.mock('#/lib/custom-animations/PressableScale', () => ({
  PressableScale: jest.requireActual<{Pressable: unknown}>('react-native')
    .Pressable,
}))
jest.mock('@lingui/react', () => ({
  useLingui: () => ({_: () => ''}),
  Trans: () => null,
}))

function profiles(count: number): AutocompleteItem[] {
  return Array.from({length: count}, (_, i) => ({
    key: `did:plc:${i}`,
    type: 'profile' as const,
    value: `@user${i}.test`,
    profile: {
      $type: 'app.bsky.actor.defs#profileViewBasic' as const,
      did: `did:plc:${i}`,
      handle: `user${i}.test`,
    } as never,
  }))
}

function unicodeEmojis(count: number): AutocompleteItem[] {
  return Array.from({length: count}, (_, i) => ({
    key: `emoji-${i}`,
    type: 'emoji' as const,
    value: '😄',
    emoji: {
      id: `smile-${i}`,
      name: 'Smiling Face',
      skins: [{native: '😄'}],
    } as never,
  }))
}

const bluemojiItem = {
  did: 'did:plc:me',
  uri: 'at://did:plc:me/blue.moji.collection.item/blobcat',
  cid: 'bafyblobcat',
  record: {
    name: ':blobcat:',
    alt: 'A blue cat',
    formats: {webp_128: {ref: 'bafkreiaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}},
  },
}

function mockItems(items: AutocompleteItem[]) {
  mockUseAutocomplete.mockReturnValue({query: '', items, isFetching: false})
}

function renderAutocomplete(props: {
  active: {type: 'profile' | 'emoji'; query: string} | null
  repo?: string
  onSelect?: (item: AutocompleteSelection) => void
}) {
  const client = new QueryClient({
    defaultOptions: {queries: {retry: false}},
  })
  return render(
    <QueryClientProvider client={client}>
      <Autocomplete
        active={props.active}
        repo={props.repo}
        onSelect={props.onSelect ?? (() => {})}
      />
    </QueryClientProvider>,
  )
}

describe('composer autocomplete on native', () => {
  it('asks for 8 profiles and shows 5', () => {
    mockItems(profiles(8))
    renderAutocomplete({active: {type: 'profile', query: 'user'}})

    expect(mockUseAutocomplete).toHaveBeenLastCalledWith(
      expect.objectContaining({type: 'profile', query: 'user', limit: 8}),
    )
    expect(screen.getAllByTestId('autocompleteButton')).toHaveLength(5)
  })

  it('asks for 5 unicode emojis when no bluemoji repo is set', async () => {
    mockItems(unicodeEmojis(5))
    mockFetchBluemojiSuggestions.mockResolvedValue([])
    renderAutocomplete({active: {type: 'emoji', query: 'smile'}})

    expect(mockUseAutocomplete).toHaveBeenLastCalledWith(
      expect.objectContaining({type: 'emoji', query: 'smile', limit: 5}),
    )
    expect(
      await screen.findAllByTestId('emojiAutocompleteButton'),
    ).toHaveLength(5)
    expect(mockFetchBluemojiSuggestions).not.toHaveBeenCalled()
    expect(screen.queryAllByTestId('bluemojiAutocompleteButton')).toHaveLength(
      0,
    )
  })

  it('shows custom and unicode emoji in the same menu', async () => {
    mockItems(unicodeEmojis(5))
    mockFetchBluemojiSuggestions.mockResolvedValue([bluemojiItem])
    const onSelect = jest.fn()
    renderAutocomplete({
      active: {type: 'emoji', query: 'blob'},
      repo: 'did:plc:me',
      onSelect,
    })

    expect(
      await screen.findAllByTestId('bluemojiAutocompleteButton'),
    ).toHaveLength(1)
    // One custom row leaves the other four visible slots for Unicode.
    expect(screen.getAllByTestId('emojiAutocompleteButton')).toHaveLength(4)
    expect(mockFetchBluemojiSuggestions).toHaveBeenCalledWith(
      expect.anything(),
      'did:plc:me',
      'blob',
    )

    fireEvent.press(screen.getByTestId('bluemojiAutocompleteButton'))
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({type: 'bluemoji', value: ':blobcat:'}),
    )
  })

  it('renders nothing while inactive', () => {
    mockItems(profiles(8))
    renderAutocomplete({active: null})

    expect(screen.queryAllByTestId('autocompleteButton')).toHaveLength(0)
  })
})
