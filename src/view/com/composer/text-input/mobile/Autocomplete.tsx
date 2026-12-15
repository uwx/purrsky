import {View} from 'react-native'
import Animated, {FadeInDown, FadeOut} from 'react-native-reanimated'
import {Trans, useLingui} from '@lingui/react/macro'
import {useQuery, useQueryClient} from '@tanstack/react-query'

import {PressableScale} from '#/lib/custom-animations/PressableScale'
import {sanitizeDisplayName} from '#/lib/strings/display-names'
import {sanitizeHandle} from '#/lib/strings/handles'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {STALE} from '#/state/queries'
import {createQueryKey} from '#/state/queries/util'
import {UserAvatar} from '#/view/com/util/UserAvatar'
import {atoms as a, platform, useTheme} from '#/alf'
import {
  type AutocompleteBluemoji,
  type AutocompleteEmoji,
  type AutocompleteItemType,
  type AutocompleteProfile,
  useAutocomplete,
} from '#/components/Autocomplete'
import {ProfileBadges} from '#/components/ProfileBadges'
import {Text} from '#/components/Typography'
import {InlineBluemoji} from '#/features/bluemoji/InlineBluemoji'
import {fetchBluemojiSuggestions} from '#/features/bluemoji/queries'
import {
  getBluemojiModeration,
  isBluemojiRenderable,
} from '#/features/bluemoji/util'

export type ActiveAutocomplete = {
  type: Extract<AutocompleteItemType, 'profile' | 'emoji'>
  query: string
}

const VISIBLE_ITEMS = 5
/*
 * Profiles hidden by moderation are filtered out after the request, so ask
 * for a few more than are shown to keep the list full.
 */
const PROFILE_REQUEST_LIMIT = 8

export type AutocompleteSelection =
  AutocompleteProfile | AutocompleteEmoji | AutocompleteBluemoji

export function Autocomplete({
  active,
  repo,
  onSelect,
}: {
  active: ActiveAutocomplete | null
  /** Bluemoji collection owner; custom emoji join the emoji menu when set. */
  repo?: string
  onSelect: (item: AutocompleteSelection) => void
}) {
  const t = useTheme()
  const queryClient = useQueryClient()
  const moderationOpts = useModerationOpts()
  const {items, isFetching} = useAutocomplete({
    type: active?.type ?? 'profile',
    query: active?.query ?? '',
    limit: active?.type === 'emoji' ? VISIBLE_ITEMS : PROFILE_REQUEST_LIMIT,
    enabled: !!active?.query,
  })
  const custom = useQuery({
    queryKey: createQueryKey('useBluemojiAutocompleteQuery', {
      repo,
      q: active?.query ?? '',
    }),
    enabled: Boolean(repo && active?.type === 'emoji' && active.query),
    staleTime: STALE.MINUTES.ONE,
    retry: false,
    queryFn: () =>
      fetchBluemojiSuggestions(queryClient, repo ?? '', active?.query ?? ''),
  })

  if (!active?.query) return null

  const customItems: AutocompleteBluemoji[] = (custom.data ?? [])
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
  const unicodeItems: AutocompleteEmoji[] = items.filter(
    item => item.type === 'emoji',
  )
  /*
   * One menu for both kinds of emoji, custom first like the web composer.
   * The native list is not scrollable, so cap custom emoji at three rows
   * and let Unicode emoji fill the remaining visible slots.
   */
  const emojiSuggestions: AutocompleteSelection[] =
    active.type === 'emoji'
      ? [...customItems.slice(0, 3), ...unicodeItems].slice(0, VISIBLE_ITEMS)
      : (items.filter(
          item => item.type === active.type,
        ) as AutocompleteProfile[])
  const suggestions = emojiSuggestions
  const emojiFetching = isFetching || custom.isFetching

  return (
    <Animated.View
      entering={FadeInDown.duration(200)}
      exiting={FadeOut.duration(100)}
      style={[
        t.atoms.bg,
        a.mt_sm,
        a.border,
        a.rounded_sm,
        t.atoms.border_contrast_high,
        {marginLeft: -62},
      ]}>
      {suggestions.length ? (
        suggestions.slice(0, VISIBLE_ITEMS).map((item, index, arr) => {
          if (item.type === 'profile') {
            return (
              <AutocompleteProfileCard
                key={item.key}
                profile={item.profile}
                itemIndex={index}
                totalItems={arr.length}
                onPress={() => onSelect(item)}
              />
            )
          }

          if (item.type === 'emoji') {
            return (
              <AutocompleteEmojiCard
                key={item.key}
                item={item}
                itemIndex={index}
                totalItems={arr.length}
                onPress={() => onSelect(item)}
              />
            )
          }

          if (item.type === 'bluemoji') {
            return (
              <AutocompleteBluemojiCard
                key={item.key}
                item={item}
                itemIndex={index}
                totalItems={arr.length}
                onPress={() => onSelect(item)}
              />
            )
          }

          return null
        })
      ) : (
        <Text style={[a.text_md, a.px_sm, a.py_md]}>
          {emojiFetching ? <Trans>Loading...</Trans> : <Trans>No result</Trans>}
        </Text>
      )}
    </Animated.View>
  )
}

function AutocompleteProfileCard({
  profile,
  itemIndex,
  totalItems,
  onPress,
}: {
  profile: AutocompleteProfile['profile']
  itemIndex: number
  totalItems: number
  onPress: () => void
}) {
  const t = useTheme()
  const displayName = sanitizeDisplayName(
    profile.displayName || sanitizeHandle(profile.handle),
  )

  return (
    <View
      style={[
        itemIndex !== totalItems - 1 && a.border_b,
        t.atoms.border_contrast_high,
        a.px_sm,
        a.py_md,
      ]}>
      <PressableScale
        testID="autocompleteButton"
        style={[a.flex_row, a.gap_lg, a.justify_between, a.align_center]}
        onPress={onPress}
        accessibilityLabel={`Select ${profile.handle}`}
        accessibilityHint="">
        <View style={[a.flex_row, a.gap_sm, a.align_center, a.flex_1]}>
          <UserAvatar
            avatar={profile.avatar ?? null}
            size={24}
            type={profile.associated?.labeler ? 'labeler' : 'user'}
          />
          <View
            style={[
              a.flex_row,
              a.align_center,
              a.gap_xs,
              platform({ios: a.flex_1}),
            ]}>
            <Text
              style={[a.text_md, a.font_semi_bold, a.leading_snug]}
              emoji
              numberOfLines={1}>
              {displayName}
            </Text>
            <ProfileBadges profile={profile} size="sm" />
          </View>
        </View>
        <Text
          style={[t.atoms.text_contrast_medium, a.text_right, a.leading_snug]}
          numberOfLines={1}>
          {sanitizeHandle(profile.handle, '@')}
        </Text>
      </PressableScale>
    </View>
  )
}

function AutocompleteEmojiCard({
  item,
  itemIndex,
  totalItems,
  onPress,
}: {
  item: AutocompleteEmoji
  itemIndex: number
  totalItems: number
  onPress: () => void
}) {
  const {t: l} = useLingui()
  const t = useTheme()

  return (
    <View
      style={[
        itemIndex !== totalItems - 1 && a.border_b,
        t.atoms.border_contrast_high,
      ]}>
      <PressableScale
        testID="emojiAutocompleteButton"
        style={[a.flex_row, a.align_center, a.gap_sm, a.px_md, a.py_sm]}
        onPress={onPress}
        accessibilityLabel={l`Insert ${item.emoji.name} emoji`}
        accessibilityHint="">
        <Text emoji style={[a.text_xl, a.leading_tight]}>
          {item.value}
        </Text>
        <View style={[a.flex_1]}>
          <Text style={[a.text_md, a.font_semi_bold, a.leading_snug]}>
            :{item.emoji.id}:
          </Text>
          <Text
            style={[t.atoms.text_contrast_medium, a.text_sm, a.leading_snug]}
            numberOfLines={1}>
            {item.emoji.name}
          </Text>
        </View>
      </PressableScale>
    </View>
  )
}

function AutocompleteBluemojiCard({
  item,
  itemIndex,
  totalItems,
  onPress,
}: {
  item: AutocompleteBluemoji
  itemIndex: number
  totalItems: number
  onPress: () => void
}) {
  const {t: l} = useLingui()
  const t = useTheme()
  const alt = item.bluemoji.record.alt
  return (
    <View
      style={[
        itemIndex !== totalItems - 1 && a.border_b,
        t.atoms.border_contrast_high,
      ]}>
      <PressableScale
        testID="bluemojiAutocompleteButton"
        style={[a.flex_row, a.align_center, a.gap_sm, a.px_md, a.py_sm]}
        onPress={onPress}
        accessibilityLabel={l`Insert ${alt || item.value} emoji`}
        accessibilityHint="">
        <InlineBluemoji
          claim={{
            did: item.bluemoji.did,
            name: item.bluemoji.record.name,
            record: {uri: item.bluemoji.uri, cid: item.bluemoji.cid},
          }}
          fallbackText={item.value}
          size={24}
          interactive={false}
        />
        <View style={[a.flex_1]}>
          <Text style={[a.text_md, a.font_semi_bold, a.leading_snug]}>
            {item.value}
          </Text>
          {alt ? (
            <Text
              style={[t.atoms.text_contrast_medium, a.text_sm, a.leading_snug]}
              numberOfLines={1}>
              {alt}
            </Text>
          ) : null}
        </View>
      </PressableScale>
    </View>
  )
}
