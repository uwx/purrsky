/**
 * Polls for unread notifications, for the badges and the Notifications
 * screen's "Refresh" pill, and marks notifications as seen.
 */

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {useQueryClient} from '@tanstack/react-query'
import {AppState} from 'react-native'
import {toDatetimeString} from '@atproto/syntax'

import BroadcastChannel from '#/lib/broadcast'
import {resetBadgeCount} from '#/lib/notifications/notifications'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {useAppviewClient, useSession} from '#/state/session'
import {IS_WEB} from '#/env'
import {app} from '#/lexicons'
import {type Notification, type UnreadCheck} from './types'
import {
  fetchUnreadCheckPage,
  markUnreadCheckSeen,
  summarizeUnreadCheck,
} from './util'
import {startWebNotificationPolling} from './webPolling'
import {rememberDislikeSeen} from './dislikes'

const UPDATE_INTERVAL = 30 * 1e3 // 30sec

const broadcast = new BroadcastChannel('NOTIFS_BROADCAST_CHANNEL')

type StateContext = string

type CheckUnread = (opts?: {
  isPoll?: boolean
  signal?: AbortSignal
}) => Promise<void>

interface ApiContext {
  /**
   * Marks notifications as seen on the server, up to `seenAt`.
   */
  markAllRead: (opts: {seenAt: Date}) => Promise<void>
}

const stateContext = createContext<StateContext>('')
stateContext.displayName = 'NotificationsUnreadStateContext'

const lastCheckContext = createContext<UnreadCheck | undefined>(undefined)
lastCheckContext.displayName = 'NotificationsUnreadLastCheckContext'

const apiContext = createContext<ApiContext>({
  async markAllRead() {},
})
apiContext.displayName = 'NotificationsUnreadApiContext'

export function Provider({children}: React.PropsWithChildren<{}>) {
  const {hasSession, currentAccount} = useSession()
  const accountDid = currentAccount?.did
  const client = useAppviewClient()
  const cache = useQueryClient()
  const moderationOpts = useModerationOpts()

  const [numUnread, setNumUnread] = useState('')
  const [lastCheck, setLastCheck] = useState<UnreadCheck>()

  const checkUnreadRef = useRef<CheckUnread | null>(null)
  /**
   * How many unread notifications the last check found, which slows polling
   * down while there are some.
   */
  const unreadCountRef = useRef(0)

  // periodic sync
  useEffect(() => {
    if (!hasSession || !checkUnreadRef.current) {
      return
    }
    if (IS_WEB) {
      return startWebNotificationPolling(async signal => {
        await checkUnreadRef.current?.({signal})
      })
    }
    const checkNative = (isPoll = false) => {
      void checkUnreadRef.current?.({isPoll}).catch(() => {})
    }
    checkNative()
    const interval = setInterval(() => checkNative(true), UPDATE_INTERVAL)
    return () => clearInterval(interval)
  }, [accountDid, hasSession])

  // listen for broadcasts
  useEffect(() => {
    const listener = ({
      data,
    }: MessageEvent<{
      accountDid?: string
      event: string
      requestedAt?: number
      seenAt?: number
    }>) => {
      if (!accountDid || data.accountDid !== accountDid) return
      const seenAt = data.seenAt
      if (typeof seenAt === 'number') {
        lastMarkedReadAt.current = Date.now()
        setLastCheck(check => markUnreadCheckSeen(check, seenAt))
      }
      if (
        data.requestedAt !== undefined &&
        data.requestedAt < lastMarkedReadAt.current
      )
        return
      unreadCountRef.current =
        data.event === '30+'
          ? 30
          : data.event === ''
            ? 0
            : parseInt(data.event, 10) || 1
      setNumUnread(data.event)
    }
    broadcast.addEventListener('message', listener)
    return () => {
      broadcast.removeEventListener('message', listener)
    }
  }, [accountDid])

  const isFetchingRef = useRef(false)
  /**
   * When notifications were last marked as seen, in ms since the epoch. A
   * check asked before then may count notifications that have been seen since.
   */
  const lastMarkedReadAt = useRef(0)

  const checkUnread: CheckUnread = async ({isPoll, signal} = {}) => {
    if (!hasSession || (!IS_WEB && AppState.currentState !== 'active')) return

    // Native reduces polling while there are already unread notifications.
    if (isPoll && unreadCountRef.current !== 0) {
      if (unreadCountRef.current >= 30 || Math.random() >= 0.5) return
    }

    if (isFetchingRef.current) return
    isFetchingRef.current = true
    try {
      // count
      const requestedAt = Date.now()
      const {notifications} = await fetchUnreadCheckPage({
        client,
        limit: 40,
        cache,
        moderationOpts,
        signal,
      })
      /*
       * Marked read while this was in flight, so the count may be stale.
       * The next check will catch up.
       */
      if (signal?.aborted || requestedAt < lastMarkedReadAt.current) {
        return
      }
      const unreadCount = countUnread(notifications)
      const unreadCountStr = unreadCount === 0 ? '' : String(unreadCount)
      unreadCountRef.current = unreadCount

      // update & broadcast
      setNumUnread(unreadCountStr)
      const check = summarizeUnreadCheck(notifications, requestedAt)
      if (IS_WEB && moderationOpts) {
        check.preview = notifications.filter(item => !item.isRead)
      }
      setLastCheck(check)
      broadcast.postMessage({accountDid, event: unreadCountStr, requestedAt})
    } finally {
      isFetchingRef.current = false
    }
  }
  checkUnreadRef.current = checkUnread

  // create API
  const api = useMemo<ApiContext>(() => {
    return {
      async markAllRead({seenAt}) {
        // update server
        await client.call(app.bsky.notification.updateSeen, {
          // toISOString always emits the Z-suffixed form the format requires
          seenAt: toDatetimeString(seenAt),
        })
        rememberDislikeSeen(accountDid, seenAt)
        lastMarkedReadAt.current = Date.now()

        // Nothing is unread any more, so polling goes back to its usual rate
        unreadCountRef.current = 0

        // update & broadcast
        setNumUnread('')
        setLastCheck(check => markUnreadCheckSeen(check, seenAt.getTime()))
        broadcast.postMessage({accountDid, event: '', seenAt: seenAt.getTime()})
        void resetBadgeCount()
      },
    }
  }, [accountDid, client])

  return (
    <stateContext.Provider value={numUnread}>
      <lastCheckContext.Provider value={lastCheck}>
        <apiContext.Provider value={api}>{children}</apiContext.Provider>
      </lastCheckContext.Provider>
    </stateContext.Provider>
  )
}

export function useUnreadNotifications() {
  return useContext(stateContext)
}

/**
 * What the last unread check found, or undefined before the first one.
 * Updated on every check, and whenever notifications are marked read.
 */
export function useLastUnreadCheck() {
  return useContext(lastCheckContext)
}

export function useUnreadNotificationsApi() {
  return useContext(apiContext)
}

function countUnread(notifications: Notification[]) {
  return notifications.filter(notif => !notif.isRead).length
}
