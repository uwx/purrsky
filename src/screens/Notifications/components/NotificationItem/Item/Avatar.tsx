import {DislikeFilled} from '#/components/PostControls/DislikeIcon'
import {View} from 'react-native'
import {moderateProfile} from '@bsky/sdk/moderation'

import {getShapeRadius, getShapeStyle} from '#/lib/shapes'
import {useEnableSquareAvatars} from '#/state/preferences/enable-square-avatars'
import {useEnableSquareButtons} from '#/state/preferences/enable-square-buttons'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {PreviewableUserAvatar} from '#/view/com/util/UserAvatar'
import {atoms as a, useTheme} from '#/alf'
import {BellRinging_Filled_Corner0_Rounded as BellRingingIcon} from '#/components/icons/BellRinging'
import {type Props as SVGIconProps, sizes} from '#/components/icons/common'
import {Contacts_Filled_Corner2_Rounded as ContactsIcon} from '#/components/icons/Contacts'
import {Heart2_Filled_Stroke2_Corner0_Rounded as HeartIcon} from '#/components/icons/Heart2'
import {LikeRepost_Stroke2_Corner2_Rounded as LikeRepostIcon} from '#/components/icons/LikeRepost'
import {PersonPlus_Filled_Corner2_Rounded as PersonPlusIcon} from '#/components/icons/Person'
import {
  Repost_Stroke2_Corner3_Rounded as RepostIcon,
  RepostRepost_Stroke2_Corner2_Rounded as RepostRepostIcon,
} from '#/components/icons/Repost'
import {StarterPack_Stroke2_Corner0_Rounded as StarterPackIcon} from '#/components/icons/StarterPack'
import {VerifiedCheck} from '#/components/icons/VerifiedCheck'
import * as Skele from '#/components/Skeleton'
import type * as bsky from '#/types/bsky'
import {usePreviewAvatarSize} from './avatarRow'
import {useItemBackgroundColor} from './Root'
import {Timestamp} from './text'

/**
 * The colour family of a notification's icon badge, used by the classic
 * (pre-redesign) notification rows.
 */
export type BadgeTone = 'follow' | 'conversation' | 'activity' | 'neutral'

/**
 * The icon that a row has in its left column instead of an avatar, saying
 * what happened.
 */
export type Glyph =
  | 'dislike'
  | 'like'
  | 'repost'
  | 'likeViaRepost'
  | 'repostViaRepost'
  | 'follow'
  | 'activity'
  | 'verified'
  | 'unverified'
  | 'starterPack'
  | 'contact'

/**
 * Activity (subscribed post) badges and icons use an orange that isn't in
 * the ALF palette yet.
 */
const ACTIVITY_ORANGE = '#F26022'

/**
 * Reply, quote and mention badges use a purple that isn't in the ALF palette
 * yet, which sets them apart from repost green and follow blue.
 */
const CONVERSATION_PURPLE = '#8679FC'

/**
 * The size of `Item.Avatar`'s avatar, for anything that stands in for it.
 */
export const AVATAR_SIZE = 42
const BADGE_SIZE = 20
/**
 * The width of the ring around the badge, in the row's background colour,
 * which sets it apart from the avatar.
 */
const BADGE_RING = 2

/**
 * The space the avatar sits in, with room below for a classic icon badge to
 * overlap its bottom-end corner.
 */
const SLOT_SIZE = {
  width: AVATAR_SIZE,
  height: AVATAR_SIZE + 4 + BADGE_RING,
}

/**
 * Where the badge's ring sits in the slot. The badge itself sticks out 2px
 * past the avatar's end edge.
 */
const BADGE_POSITION = {
  end: -(2 + BADGE_RING),
  bottom: 0,
}

/**
 * The left column's styles: as wide as an avatar, with everything centred
 * so that timestamps line up from row to row.
 */
const COLUMN = [a.align_center, a.gap_xs, {width: AVATAR_SIZE}]

/**
 * The author's avatar, for rows about one person's post, with an optional
 * classic icon badge and the time under it.
 */
export function Avatar({
  profile,
  date,
  icon: Icon,
  tone = 'follow',
}: {
  profile: bsky.profile.AnyProfileView
  /** When the notification happened, shown under the avatar. */
  date?: string
  /** Classic row badge. Omit for an unbadged avatar. */
  icon?: React.ComponentType<SVGIconProps>
  tone?: BadgeTone
}) {
  const t = useTheme()
  const shape = useEnableSquareButtons()
  const ringColor = useItemBackgroundColor()
  const moderationOpts = useModerationOpts()
  const moderation = moderationOpts
    ? moderateProfile(profile, moderationOpts)
    : undefined
  const badgeColor = {
    follow: t.palette.primary_500,
    conversation: CONVERSATION_PURPLE,
    activity: ACTIVITY_ORANGE,
    neutral: t.palette.contrast_500,
  }[tone]
  const badgeRadius = getShapeRadius(shape, 4, BADGE_SIZE / 2)

  return (
    <View style={COLUMN}>
      <View
        style={[
          SLOT_SIZE,
          // Without a badge, the avatar sits vertically centred in its slot
          !Icon && a.justify_center,
        ]}>
        <PreviewableUserAvatar
          size={AVATAR_SIZE}
          profile={profile}
          moderation={moderation?.ui('avatar')}
          type={profile.associated?.labeler ? 'labeler' : 'user'}
          // It would overlap the timestamp or badge. The red ring still says
          // they're live
          hideLiveBadge
        />
        {Icon && (
          <View
            style={[
              a.absolute,
              {borderRadius: badgeRadius === 0 ? 0 : badgeRadius + BADGE_RING},
              BADGE_POSITION,
              {padding: BADGE_RING, backgroundColor: ringColor},
            ]}>
            <View
              style={[
                getShapeStyle(shape, a.rounded_sm, a.rounded_full),
                a.align_center,
                a.justify_center,
                {
                  width: BADGE_SIZE,
                  height: BADGE_SIZE,
                  backgroundColor: badgeColor,
                },
              ]}>
              <Icon size="xs" fill={t.palette.white} />
            </View>
          </View>
        )}
      </View>
      {date && <Timestamp date={date} align="center" />}
    </View>
  )
}

/**
 * The size of an `Icon`, the `xl` icon size its glyphs are drawn at.
 */
const ICON_SIZE = sizes.xl

/**
 * The left column of a row about what someone did, as in v1: a large icon
 * saying what happened, where the avatar would be, with the time under it.
 * The people are in the row's `Item.AvatarRow` instead.
 */
export function Icon({glyph, date}: {glyph: Glyph; date?: string}) {
  const previewAvatarSize = usePreviewAvatarSize()
  return (
    <View
      style={[
        COLUMN,
        {marginTop: (previewAvatarSize - ICON_SIZE) / 2},
      ]}>
      <GlyphIcon glyph={glyph} />
      {date && <Timestamp date={date} align="center" />}
    </View>
  )
}

function GlyphIcon({glyph}: {glyph: Glyph}) {
  const t = useTheme()

  switch (glyph) {
    case 'dislike':
      return <DislikeFilled size="xl" fill={t.palette.primary_500} />
    case 'like':
      return <HeartIcon size="xl" fill={t.palette.pink} />
    case 'repost':
      return <RepostIcon size="xl" fill={t.palette.positive_500} />
    case 'likeViaRepost':
      return <LikeRepostIcon size="xl" fill={t.palette.pink} />
    case 'repostViaRepost':
      return <RepostRepostIcon size="xl" fill={t.palette.positive_500} />
    case 'follow':
      return <PersonPlusIcon size="xl" fill={t.palette.primary_500} />
    case 'activity':
      return <BellRingingIcon size="xl" fill={t.palette.yellow} />
    case 'verified':
      return <VerifiedCheck size="xl" fill={t.palette.primary_500} />
    case 'unverified':
      return <VerifiedCheck size="xl" fill={t.palette.contrast_500} />
    case 'starterPack':
      return <StarterPackIcon size="xl" fill={t.palette.primary_500} />
    case 'contact':
      return <ContactsIcon size="xl" fill={t.palette.primary_500} />
  }
}

/**
 * Stands in for an `Avatar` while the row loads.
 */
export function AvatarSkeleton({
  withTimestamp = false,
  withBadge = false,
}: {
  withTimestamp?: boolean
  withBadge?: boolean
}) {
  const avatarShape = useEnableSquareAvatars()
  const shape = useEnableSquareButtons()
  const ringColor = useItemBackgroundColor()
  const badgeRadius = getShapeRadius(shape, 4, BADGE_SIZE / 2)

  return (
    <View style={COLUMN}>
      <View style={[SLOT_SIZE, !withBadge && a.justify_center]}>
        <Skele.Circle
          size={AVATAR_SIZE}
          style={getShapeStyle(avatarShape, a.rounded_sm, a.rounded_full)}
        />
        {withBadge && (
          <View
            style={[
              a.absolute,
              {borderRadius: badgeRadius === 0 ? 0 : badgeRadius + BADGE_RING},
              BADGE_POSITION,
              {padding: BADGE_RING, backgroundColor: ringColor},
            ]}>
            <Skele.Circle
              blend
              size={BADGE_SIZE}
              style={getShapeStyle(shape, a.rounded_sm, a.rounded_full)}
            />
          </View>
        )}
      </View>
      {withTimestamp && <TimestampSkeleton />}
    </View>
  )
}

/**
 * Stands in for an `Icon` while the row loads.
 */
export function IconSkeleton({
  withTimestamp = false,
}: {
  withTimestamp?: boolean
}) {
  const previewAvatarSize = usePreviewAvatarSize()
  return (
    <View
      style={[
        COLUMN,
        {marginTop: (previewAvatarSize - ICON_SIZE) / 2},
      ]}>
      <Skele.Circle size={ICON_SIZE} />
      {withTimestamp && <TimestampSkeleton />}
    </View>
  )
}

/**
 * Stands in for `Item.Timestamp`, e.g. "7m".
 */
function TimestampSkeleton() {
  return <Skele.Text blend style={[a.text_sm, {width: 20}]} />
}
