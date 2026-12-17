import {useState} from 'react'
import {useLingui} from '@lingui/react/macro'

import {sanitizeHandle} from '#/lib/strings/handles'
import {
  type InboxFilter,
  type InboxOrder,
  sidebarRows,
  sidebarTarget,
} from '#/state/queries/notifications/sidebar'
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

const sortKey = 'ceesky.notifications.sidebar.sort'

export function NotificationInbox() {
  const {t: l} = useLingui()
  const t = useTheme()
  const labelFor = useActionLabel()
  const unread = useUnreadNotifications()
  const check = useLastUnreadCheck()
  const {markAllRead} = useUnreadNotificationsApi()
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [order, setOrder] = useState<InboxOrder>(() =>
    localStorage.getItem(sortKey) === 'recent' ? 'recent' : 'conversations',
  )
  const [clearing, setClearing] = useState(false)
  const rows = sidebarRows(unread ? (check?.preview ?? []) : [], filter, order)
  const clear = async () => {
    if (!unread || clearing) return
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
          {!!unread && (
            <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
              {unread}
            </Text>
          )}
        </Link>
        <button
          type="button"
          className="ceesky-inbox-clear"
          onClick={() => void clear()}
          disabled={!unread || clearing}>
          {l`Mark all as read`}
        </button>
      </div>
      <div className="ceesky-inbox-options">
        <select
          aria-label={l`Filter notifications`}
          value={filter}
          onChange={e => setFilter(e.target.value as InboxFilter)}>
          <option value="all">{l`All activity`}</option>
          <option value="conversations">{l`Conversations`}</option>
          <option value="reactions">{l`Reactions`}</option>
        </select>
        <select
          aria-label={l`Sort notifications`}
          value={order}
          onChange={e => {
            const value = e.target.value as InboxOrder
            setOrder(value)
            localStorage.setItem(sortKey, value)
          }}>
          <option value="conversations">{l`Conversations first`}</option>
          <option value="recent">{l`Newest first`}</option>
        </select>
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
        {!rows.length && (
          <Text style={[a.py_sm, a.text_sm, t.atoms.text_contrast_medium]}>
            {!check?.preview
              ? l`Checking notifications…`
              : unread && filter !== 'all'
                ? l`No new notifications in this filter`
                : unread
                  ? l`Updating notifications…`
                  : l`You're all caught up`}
          </Text>
        )}
      </div>
    </section>
  )
}
