import {useEffect, useRef} from 'react'
import {useSift} from '@bsky.app/sift'
import {useQuery, useQueryClient} from '@tanstack/react-query'
import {type Editor} from '@tiptap/react'
import {
  findSuggestionMatch,
  type SuggestionOptions,
  type SuggestionProps,
} from '@tiptap/suggestion'

import {isEmojiShortcodeQuery} from '#/lib/strings/emoji-manip'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {STALE} from '#/state/queries'
import {createQueryKey} from '#/state/queries/util'
import {
  Autocomplete,
  type AutocompleteBluemoji,
  type AutocompleteItem,
  useAutocomplete,
} from '#/components/Autocomplete'
import {useEmojiSearch} from '#/components/Autocomplete/useAutocomplete/useEmojiSearch'
import {isBluemojiSuggestionAllowed} from '#/features/bluemoji/editor'
import {fetchBluemojiSuggestions} from '#/features/bluemoji/queries'
import {
  type BluemojiItem,
  findExactBluemoji,
  getBluemojiModeration,
  isBluemojiRenderable,
} from '#/features/bluemoji/util'

export type EmojiSuggestion = SuggestionProps
export type BluemojiSuggestionContext = {
  update: (suggestion: EmojiSuggestion | null) => void
  isOpen: boolean
}

/** TipTap detects the token; upstream Sift owns the results and keyboard UI. */
export function createBluemojiSuggestion(
  context: React.RefObject<BluemojiSuggestionContext>,
): Partial<SuggestionOptions> {
  return {
    char: ':',
    allowToIncludeChar: true,
    /*
     * TipTap takes any run of non-space characters after the colon as a
     * query. Only stay active for something that looks like a shortcode, so
     * emoticons and times are left alone, matching the native composer. A
     * trailing colon is kept in the match so a just-closed shortcode can be
     * converted by ComposerEmojiAutocomplete.
     */
    findSuggestionMatch(config) {
      const match = findSuggestionMatch(config)
      if (!match) return null
      const shortcode = match.query.endsWith(':')
        ? match.query.slice(0, -1)
        : match.query
      return isEmojiShortcodeQuery(shortcode) ? match : null
    },
    allow: ({state, range}) => isBluemojiSuggestionAllowed(state, range.from),
    items: () => [],
    render: () => ({
      onStart: props => context.current.update(props),
      onUpdate: props => context.current.update(props),
      onExit: () => context.current.update(null),
      onKeyDown: ({event}) =>
        context.current.isOpen &&
        !event.isComposing &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        [
          'ArrowUp',
          'ArrowDown',
          'Enter',
          'Tab',
          'Home',
          'End',
          'Escape',
        ].includes(event.key),
    }),
  }
}

export function ComposerEmojiAutocomplete({
  editor,
  suggestion,
  repo,
  onSelectBluemoji,
  context,
  closePopup,
}: {
  editor: Editor
  suggestion: EmojiSuggestion
  repo?: string
  onSelectBluemoji?: (item: BluemojiItem) => string
  context: React.RefObject<BluemojiSuggestionContext>
  closePopup: React.RefObject<(() => boolean) | null>
}) {
  const sift = useSift({
    placement: 'bottom-start',
    offset: 4,
    dynamicWidth: true,
  })
  const queryClient = useQueryClient()
  const moderationOpts = useModerationOpts()
  const emojiSearch = useEmojiSearch()
  /*
   * With allowToIncludeChar the closing colon stays in the query. A query
   * ending in one is a completed shortcode: no menu is shown for it, and a
   * shortcode typed shut converts to its exact match below.
   */
  const completed = suggestion.query.endsWith(':')
  const query = completed ? suggestion.query.slice(0, -1) : suggestion.query
  const {items: unicode} = useAutocomplete({
    type: 'emoji',
    query,
  })
  const custom = useQuery({
    queryKey: createQueryKey('useBluemojiAutocompleteQuery', {
      repo,
      q: query,
    }),
    enabled: Boolean(repo && onSelectBluemoji && query),
    staleTime: STALE.MINUTES.ONE,
    retry: false,
    queryFn: () => fetchBluemojiSuggestions(queryClient, repo ?? '', query),
  })
  const customItems: AutocompleteBluemoji[] = (
    onSelectBluemoji ? (custom.data ?? []) : []
  )
    .filter(
      item =>
        isBluemojiRenderable(item) &&
        getBluemojiModeration(item, moderationOpts) === 'ignore',
    )
    .map(item => ({
      key: item.uri,
      type: 'bluemoji',
      value: item.record.name,
      bluemoji: item,
    }))
  const data = completed
    ? []
    : customItems.length
      ? [
          ...customItems.slice(0, unicode.length ? 4 : 8),
          ...unicode.slice(0, 4),
        ]
      : unicode
  context.current.isOpen = data.length > 0

  /*
   * The query the list was last shown for, and the document it was in. A
   * completed shortcode is only converted when it follows its own
   * unfinished form and the document changed in between, which means the
   * closing colon was just typed. Text that already held a completed
   * shortcode (a draft, a paste, an undo) is left as written.
   */
  const prevOpenRef = useRef<{query: string; doc: unknown} | null>(null)
  if (!completed) {
    prevOpenRef.current = {query, doc: editor.state.doc}
  }
  const convertedRef = useRef<string | null>(null)
  const {range} = suggestion
  useEffect(() => {
    if (!completed) return
    const prev = prevOpenRef.current
    const wasJustClosed = prev?.query === query && prev.doc !== editor.state.doc
    if (!wasJustClosed) return
    const key = `${range.from}:${range.to}:${query}`
    if (convertedRef.current === key) return
    // Wait for verified custom results before deciding the exact match.
    if (onSelectBluemoji && repo && custom.isFetching) return
    convertedRef.current = key
    void (async () => {
      const textNow = editor.state.doc.textBetween(range.from, range.to)
      if (textNow !== `:${query}:`) return
      const exactBluemoji = onSelectBluemoji
        ? findExactBluemoji(
            customItems.map(item => item.bluemoji),
            query,
          )
        : undefined
      if (exactBluemoji && onSelectBluemoji) {
        const value = onSelectBluemoji(exactBluemoji)
        editor.chain().focus().insertContentAt(range, value).run()
      } else {
        const [exactItem] = await emojiSearch(query, 1, true)
        if (!exactItem) return
        if (editor.state.doc.textBetween(range.from, range.to) !== `:${query}:`)
          return
        editor.chain().focus().insertContentAt(range, exactItem.value).run()
      }
      context.current.update(null)
    })()
  }, [
    completed,
    query,
    range,
    editor,
    customItems,
    custom.isFetching,
    moderationOpts,
    onSelectBluemoji,
    repo,
    emojiSearch,
    context,
  ])

  const dismiss = () => context.current.update(null)
  useEffect(() => {
    sift.targetProps.ref(editor.view.dom)
    return () => sift.targetProps.ref(null)
  }, [editor, sift.targetProps.ref])
  useEffect(() => {
    const input = editor.view.dom
    input.setAttribute('role', 'combobox')
    input.setAttribute('aria-autocomplete', 'list')
    input.setAttribute('aria-controls', sift.id)
    input.setAttribute('aria-expanded', String(data.length > 0))
    return () => {
      for (const attribute of [
        'role',
        'aria-autocomplete',
        'aria-controls',
        'aria-expanded',
      ]) {
        input.removeAttribute(attribute)
      }
    }
  }, [editor, sift.id, data.length])
  useEffect(() => {
    const rect = suggestion.clientRect?.()
    if (!rect) return
    sift.refs.setAnchor({
      getBoundingClientRect: () =>
        new DOMRect(rect.x, rect.y, Math.max(rect.width, 1), rect.height),
    })
    void sift.updatePosition()
  }, [suggestion, sift.refs.setAnchor, sift.updatePosition])
  useEffect(() => {
    closePopup.current = () => {
      if (!context.current.isOpen) return false
      context.current.update(null)
      return true
    }
    return () => {
      closePopup.current = null
      context.current.isOpen = false
    }
  }, [context, closePopup])

  const select = (item: AutocompleteItem) => {
    const value =
      item.type === 'bluemoji'
        ? onSelectBluemoji?.(item.bluemoji)
        : item.type === 'emoji'
          ? item.value
          : undefined
    if (value)
      editor
        .chain()
        .focus()
        .insertContentAt(suggestion.range, `${value} `)
        .run()
    dismiss()
  }
  if (!data.length) return null
  return (
    <Autocomplete
      sift={sift}
      data={data}
      onSelect={select}
      onDismiss={dismiss}
    />
  )
}
