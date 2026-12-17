import {AtUri} from '@atproto/syntax'

import {makeProfileLink} from '#/lib/routes/links'
import {type Notification} from './types'

export type InboxFilter = 'all' | 'conversations' | 'reactions'
export type InboxOrder = 'conversations' | 'recent'

function category(reason: string): InboxFilter {
  switch (reason) {
    case 'mention':
    case 'reply':
    case 'quote':
      return 'conversations'
    case 'like':
    case 'repost':
    case 'like-via-repost':
    case 'repost-via-repost':
      return 'reactions'
    default:
      return 'all'
  }
}

export function sidebarRows(
  notifications: Notification[],
  filter: InboxFilter,
  order: InboxOrder,
) {
  const groups = new Map<string, {item: Notification; actors: Set<string>}>()
  for (const item of notifications) {
    const kind = category(item.reason)
    if (item.isRead || (filter !== 'all' && filter !== kind)) continue
    const key =
      kind === 'reactions' && item.reasonSubject
        ? item.reason + ':' + item.reasonSubject
        : item.uri
    const group = groups.get(key)
    if (group) {
      group.actors.add(item.author.did)
      if (item.indexedAt > group.item.indexedAt) group.item = item
    } else {
      groups.set(key, {item, actors: new Set([item.author.did])})
    }
  }
  return Array.from(groups.values()).sort((a, b) => {
    if (order === 'conversations') {
      const priority =
        Number(category(b.item.reason) === 'conversations') -
        Number(category(a.item.reason) === 'conversations')
      if (priority) return priority
    }
    return Date.parse(b.item.indexedAt) - Date.parse(a.item.indexedAt)
  })
}

export function sidebarTarget(item: Notification) {
  if (item.reason === 'follow') return makeProfileLink(item.author)
  const uri =
    category(item.reason) === 'reactions' ? item.reasonSubject : item.uri
  if (uri) {
    const subject = new AtUri(uri)
    if (subject.collection === 'app.bsky.feed.post') {
      return `/profile/${subject.hostname}/post/${subject.rkey}`
    }
    if (subject.collection === 'app.bsky.feed.generator') {
      return `/profile/${subject.hostname}/feed/${subject.rkey}`
    }
  }
  return '/notifications'
}
