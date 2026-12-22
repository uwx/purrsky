import {View} from 'react-native'
import {moderatePost} from '@bsky/sdk/moderation'

import {POST_TOMBSTONE, usePostShadow} from '#/state/cache/post-shadow'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {
  useNotificationQuietRepeatedAuthors,
  useNotificationRowRedesign,
  useNotificationTimestampsUnderAvatars,
} from '#/state/preferences/witchsky-ui'
import {atoms as a} from '#/alf'
import {
  NotificationMentionSmall_Filled_Corner0_Rounded as MentionIcon,
  NotificationQuoteSmall_Filled_Corner0_Rounded as QuoteIcon,
  NotificationReplySmall_Filled_Corner0_Rounded as ReplyIcon,
} from '#/components/icons/Notification'
import {usePostLabels} from '#/components/moderation/PostAlerts'
import * as Item from '../Item'
import {makePostLink} from '../links'
import type {NotificationOf} from '../types'

/** Single-post notifications share the author, post, and actions. */
export function PostNotification({
  notification,
  followsSameAuthor,
}: {
  notification: NotificationOf<'reply' | 'quote' | 'mention'>
  followsSameAuthor: boolean
}) {
  const {post, parent} = notification
  const shadow = usePostShadow(post)
  const opts = useModerationOpts()
  const moderation = opts ? moderatePost(post, opts) : undefined
  const quietRepeatedAuthors = useNotificationQuietRepeatedAuthors()
  const labels = usePostLabels(
    moderation?.ui('contentView'),
    followsSameAuthor,
    quietRepeatedAuthors,
  )
  const redesign = useNotificationRowRedesign()
  const timestampsUnderAvatars = useNotificationTimestampsUnderAvatars()
  const date = timestampsUnderAvatars ? notification.indexedAt : undefined

  if (shadow === POST_TOMBSTONE) return null

  return (
    <Item.NotificationPostSkin post={post}>
      <Item.Root
        href={makePostLink(post)}
        postUri={post.uri}
        isRead={notification.isRead}
        // Actions in the row need to be individually reachable
        accessible={false}
        testID={`notification-${notification.type}-${notification.id}`}>
        {redesign ? (
          <>
            <Item.Avatar profile={post.author} date={date} />
            <Item.Content style={[a.gap_sm]}>
              <View style={[a.gap_xs]}>
                {notification.type === 'reply' ? (
                  <Item.ReplyAction parent={notification.parent} />
                ) : notification.type === 'quote' ? (
                  <Item.QuoteAction />
                ) : (
                  <Item.MentionAction />
                )}
                <View style={[a.flex_row, a.align_center]}>
                  <View style={[a.flex_shrink]}>
                    <Item.Author profile={post.author} />
                  </View>
                  {labels?.header}
                </View>
                {notification.type !== 'reply' && parent && (
                  <Item.ReplyContext parent={parent} variant="inReply" />
                )}
                <Item.PostBody
                  post={post}
                  moderation={moderation}
                  labelUI={labels?.row}
                />
              </View>
              {!timestampsUnderAvatars && (
                <Item.Timestamp date={notification.indexedAt} />
              )}
              <Item.PostActions post={post} />
            </Item.Content>
          </>
        ) : (
          <>
            <Item.Avatar
              profile={post.author}
              icon={
                notification.type === 'reply'
                  ? ReplyIcon
                  : notification.type === 'quote'
                    ? QuoteIcon
                    : MentionIcon
              }
              tone="conversation"
              date={date}
            />
            <Item.Content style={[a.gap_sm]}>
              <View style={[a.gap_xs]}>
                <Item.Author profile={post.author} />
                {parent && (
                  <Item.ReplyContext
                    parent={parent}
                    variant={
                      notification.type === 'reply' ? 'reply' : 'inReply'
                    }
                  />
                )}
                <Item.PostBody
                  post={post}
                  moderation={moderation}
                  labelUI={moderation?.ui('contentView')}
                />
                {!timestampsUnderAvatars && (
                  <Item.Timestamp date={notification.indexedAt} />
                )}
              </View>
              <Item.PostActions post={post} />
            </Item.Content>
          </>
        )}
      </Item.Root>
    </Item.NotificationPostSkin>
  )
}
