import {useState} from 'react'
import {useLingui} from '@lingui/react/macro'

import {sanitizeHandle} from '#/lib/strings/handles'
import {sidebarRows, sidebarTarget} from '#/state/queries/notifications/sidebar'
import {type Notification} from '#/state/queries/notifications/types'
import {
  useLastUnreadCheck,
  useUnreadNotifications,
  useUnreadNotificationsApi,
} from '#/state/queries/notifications/unread'
import {TimeElapsed} from '#/view/com/util/TimeElapsed'
import {atoms as a, useTheme} from '#/alf'
import {Link} from '#/components/Link'
import * as Toast from '#/components/Toast'
import {Text} from '#/components/Typography'

function useActionLabel() {
  const {t: l} = useLingui()
  return (item: Notification) => {
    switch (item.reason) {
      case 'dislike':
        return l`Disliked your post`
      case 'like':
        return item.reasonSubject?.includes('/app.bsky.feed.generator/')
          ? l`Liked your feed`
          : l`Liked your post`
      case 'repost':
        return l`Reposted your post`
      case 'like-via-repost':
        return l`Liked your repost`
      case 'repost-via-repost':
        return l`Reposted your repost`
      case 'reply':
        return l`Replied to you`
      case 'mention':
        return l`Mentioned you`
      case 'quote':
        return l`Quoted your post`
      case 'follow':
        return l`Followed you`
      case 'subscribed-post':
        return l`Posted`
      case 'starterpack-joined':
        return l`Joined via your starter pack`
      default:
        return l`New notification`
    }
  }
}

export function NotificationInbox() {
  const {t: l} = useLingui()
  const t = useTheme()
  const labelFor = useActionLabel()
  const unread = useUnreadNotifications()
  const check = useLastUnreadCheck()
  const {markAllRead} = useUnreadNotificationsApi()
  const [clearing, setClearing] = useState(false)
  if (!unread || !check?.preview?.length) return null
  const rows = sidebarRows(check.preview)
  if (!rows.length) return null

  const clear = async () => {
    if (clearing) return
    setClearing(true)
    try {
      await markAllRead({seenAt: new Date()})
    } catch {
      Toast.show(l`Could not mark notifications as read. Try again.`, {
        type: 'error',
      })
    } finally {
      setClearing(false)
    }
  }

  return (
    <section className="ceesky-inbox" aria-label={l`Notifications`}>
      <div className="ceesky-inbox-header">
        <Link
          to="/notifications"
          label={l`View all notifications`}
          style={[a.flex_row, a.align_center, a.gap_xs]}>
          <Text style={[a.font_bold, a.text_md]}>{l`Notifications`}</Text>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {unread}
          </Text>
        </Link>
        <button
          type="button"
          className="ceesky-inbox-clear"
          onClick={() => void clear()}
          disabled={clearing}>
          {l`Mark all as read`}
        </button>
      </div>
      <div className="ceesky-inbox-rows">
        {rows.map(({item, actors}) => {
          const actor = sanitizeHandle(item.author.handle, '@')
          const otherCount = actors.size - 1
          const people = otherCount ? l`${actor} +${otherCount}` : actor
          const action = labelFor(item)
          return (
            <Link
              key={item.uri}
              to={sidebarTarget(item)}
              label={l`${people} · ${action}`}
              style={[a.flex_col, a.align_start, a.py_sm, a.gap_2xs]}>
              <Text numberOfLines={1} style={[a.font_semi_bold, a.text_sm]}>
                {people}
              </Text>
              <TimeElapsed timestamp={item.indexedAt}>
                {({timeElapsed}) => (
                  <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                    {action} · {timeElapsed}
                  </Text>
                )}
              </TimeElapsed>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
