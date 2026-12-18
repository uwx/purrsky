import {type Client} from '@atproto/lex'
import {
  type AtUriString,
  type DidString,
  type ISODatetimeString,
} from '@atproto/syntax'
import {type QueryClient} from '@tanstack/react-query'

import {getDidDocumentUrl} from '#/lib/atproto/did'
import {getConstellationInstance} from '#/state/preferences/constellation-instance'
import {readPlcDirectory} from '#/state/preferences/plc-directory'
import {
  asUri,
  type ConstellationLink,
  constellationLinks,
} from '#/state/queries/constellation'
import {IS_WEB} from '#/env'
import {app} from '#/lexicons'
import {appNotificationSettings} from './settings-query'
import {type Notification} from './types'
import {type NotificationView} from './grouped/types'

type Entry = {
  actor: DidString
  uri: AtUriString
  post: AtUriString
  cid: string
  indexedAt: ISODatetimeString
}

type Reaction = {
  entry: Entry
  author: Omit<app.bsky.actor.defs.ProfileViewDetailed, '$type'>
  post: app.bsky.feed.defs.PostView
}
type Page = {items: Reaction[]; cursor?: string}
const empty: Page = {items: []}

// Some AppViews omit seenAt from an empty notification page.
export function dislikeSeenAt(did: string | undefined, server?: string) {
  if (!did || !IS_WEB) return server
  try {
    const saved = localStorage.getItem('ceesky.dislikes.seen.' + did)
    return saved && (!server || Date.parse(saved) > Date.parse(server))
      ? saved
      : server
  } catch {
    return server
  }
}

export function rememberDislikeSeen(did: string | undefined, seenAt: Date) {
  if (!did || !IS_WEB) return
  try {
    const latest = dislikeSeenAt(did, seenAt.toISOString())
    if (latest) localStorage.setItem('ceesky.dislikes.seen.' + did, latest)
  } catch {
    /* The server marker remains authoritative when storage is unavailable. */
  }
}

/**
 * The PDS endpoint from a DID document. Kept local instead of importing
 * resolve-identity, which pulls the session and query graph back through the
 * notifications helpers and leaves a module half-initialized.
 */
async function resolvePdsServiceUrl(did: `did:${string}:${string}`) {
  const url = getDidDocumentUrl(did, readPlcDirectory())
  if (!url) return undefined
  const doc = (await (await fetch(url)).json()) as {
    service?: {id?: string; serviceEndpoint?: string}[]
  }
  return doc.service?.find(s => s.id === '#atproto_pds')?.serviceEndpoint
}

/** Linking records by request URL; a failed load is not kept. */
const recordCache = new Map<string, Promise<any>>()
function cachedRecord<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = recordCache.get(key)
  if (hit) return hit
  const promise = load()
  recordCache.set(key, promise)
  if (recordCache.size > 256) {
    recordCache.delete(recordCache.keys().next().value!)
  }
  promise.catch(() => recordCache.delete(key))
  return promise
}

/** At most this many of the viewer's recent posts are scanned per page. */
const postsPerPage = 10
const maxEntries = 40

/**
 * Dislikes received on the viewer's recent posts, read from Constellation.
 * There is no AppView notification kind for `net.bisks.dislike`, so this walks
 * the viewer's author feed and asks Constellation for backlinks on each post.
 */
export async function dislikePage(
  client: Client,
  cache: QueryClient,
  before?: string,
): Promise<Page> {
  const did = client.did
  if (!IS_WEB || !did) return empty
  const instance = getConstellationInstance()
  try {
    const prefs = await cache.fetchQuery({
      ...appNotificationSettings(client),
      staleTime: 60_000,
    })
    if (!prefs.like.list) return empty

    const feed = await cache.fetchQuery({
      queryKey: ['received-dislikes-posts', did, before ?? null],
      staleTime: 30_000,
      retry: false,
      queryFn: () =>
        client.call(app.bsky.feed.getAuthorFeed, {
          actor: did,
          limit: 30,
          cursor: before,
        }),
    })
    const posts = feed.feed
      .filter(
        item =>
          !item.reason &&
          item.post.author.did === did &&
          item.post.uri.startsWith(`at://${did}/app.bsky.feed.post/`),
      )
      .slice(0, postsPerPage)
      .map(item => item.post)
    if (!posts.length) return empty
    const postByUri = new Map<string, (typeof posts)[number]>(
      posts.map(post => [post.uri as string, post]),
    )

    const links: ConstellationLink[] = []
    const seen = new Set<string>()
    for (const post of posts) {
      if (links.length >= maxEntries) break
      for await (const link of constellationLinks(instance, {
        target: post.uri,
        collection: 'net.bisks.dislike',
        path: '.subject.uri',
      })) {
        const key = `${link.did}/${link.rkey}`
        if (seen.has(key)) continue
        seen.add(key)
        links.push(link)
        if (links.length >= maxEntries) break
      }
    }
    if (!links.length) return {items: [], cursor: feed.cursor}

    const entries = (
      await Promise.all(
        links.map(async link => {
          try {
            const service = await resolvePdsServiceUrl(link.did)
            if (!service) return undefined
            const request = `${service}/xrpc/com.atproto.repo.getRecord?repo=${link.did}&collection=${link.collection}&rkey=${link.rkey}`
            const response = await cachedRecord<{
              value?: {
                $type?: string
                subject?: {uri?: string}
                createdAt?: string
              }
              cid?: string
            }>(request, async () => {
              const res = await fetch(request)
              if (!res.ok) throw new Error('Record fetch failed')
              return res.json()
            })
            const record = response.value
            const subject = record?.subject?.uri
            const post =
              typeof subject === 'string' ? postByUri.get(subject) : undefined
            if (
              link.did === did ||
              record?.$type !== 'net.bisks.dislike' ||
              !post
            )
              return undefined
            return {
              entry: {
                actor: link.did as DidString,
                uri: asUri(link) as AtUriString,
                post: post.uri,
                cid: response.cid ?? '',
                indexedAt: (record.createdAt ??
                  new Date().toISOString()) as ISODatetimeString,
              },
              post,
            }
          } catch {
            return undefined
          }
        }),
      )
    ).filter(entry => entry !== undefined)

    const dids = [...new Set(entries.map(e => e.entry.actor))]
    async function profiles() {
      const result = []
      for (let i = 0; i < dids.length; i += 25) {
        const {profiles} = await client.call(app.bsky.actor.getProfiles, {
          actors: dids.slice(i, i + 25),
        })
        result.push(...profiles)
      }
      return result
    }
    const actors = await cache.fetchQuery({
      queryKey: ['dislike-actors', did, dids],
      queryFn: profiles,
      staleTime: 30_000,
    })
    return {
      cursor: feed.cursor,
      items: entries.flatMap(({entry, post}) => {
        const author = actors.find(a => a.did === entry.actor)
        const v = author?.viewer
        if (
          !author ||
          post.viewer?.threadMuted ||
          v?.muted ||
          v?.mutedByList ||
          v?.blockedBy ||
          v?.blocking ||
          v?.blockingByList ||
          (prefs.like.include === 'accepted' && !v?.following)
        )
          return []
        const {$type: _detailType, ...profile} = author
        return [{entry, author: profile, post}]
      }),
    }
  } catch {
    // A supplemental source outage must leave ordinary notifications usable.
    return empty
  }
}

export function dislikeNotices(page: Page, seenAt?: string): Notification[] {
  return page.items.map(({entry, author, post}) => ({
    uri: entry.uri,
    cid: entry.cid,
    author,
    reason: 'dislike',
    reasonSubject: post.uri,
    record: {
      $type: 'net.bisks.dislike',
      subject: {uri: post.uri, cid: post.cid},
    },
    indexedAt: entry.indexedAt,
    isRead: Date.parse(entry.indexedAt) <= Date.parse(seenAt ?? ''),
  }))
}

export function dislikeGroups(page: Page, following: boolean, seenAt?: string) {
  const groups = new Map<string, Extract<NotificationView, {type: 'dislike'}>>()
  for (const {entry, author, post} of page.items) {
    if (following && !author.viewer?.following) continue
    const group = groups.get(post.uri)
    if (group) {
      if (!group.actorDids.includes(author.did)) {
        group.actorDids.push(author.did)
        group.actors.push(author)
        group.count++
      }
    } else {
      groups.set(post.uri, {
        type: 'dislike',
        id: entry.uri,
        post,
        actors: [author],
        actorDids: [author.did],
        count: 1,
        indexedAt: entry.indexedAt,
        isRead: Date.parse(entry.indexedAt) <= Date.parse(seenAt ?? ''),
      })
    }
  }
  return [...groups.values()]
}
