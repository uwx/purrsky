import {
  type AppBskyActorDefs,
  AppBskyGraphVerification,
  AtUri,
} from '@atproto/api'
import {type QueryClient, useQuery} from '@tanstack/react-query'

import {
  EUROSKY_DEFAULT_VERIFIER_LIST_URI,
  PUBLIC_BSKY_SERVICE,
  STARTER_PACK_MAX_SIZE,
} from '#/lib/constants'
import {useDeferredEnable} from '#/lib/hooks/useDeferredEnable'
import {createServiceClient} from '#/lib/lexClient'
import * as persisted from '#/state/persisted'
import {STALE} from '#/state/queries'
import {app} from '#/lexicons'
import {type AnyProfileView} from '#/types/bsky/profile'
import {useConstellationInstance} from '../preferences/constellation-instance'
import {
  useDeerVerificationEnabled,
  useDeerVerificationTrustAppView,
  useDeerVerificationTrusted,
  useEuroskyDefaultVerifiers,
} from '../preferences/deer-verification'
import {
  asUri,
  asyncGenCollect,
  asyncGenDedupe,
  asyncGenFilter,
  asyncGenTryMap,
  type ConstellationLink,
  constellationLinks,
} from './constellation'
import {LRU} from './direct-fetch-record'
import {resolvePdsServiceUrl} from './resolve-identity'

const RQKEY_ROOT = 'deer-verification'
export const RQKEY = (did: string, trusted: Set<string>) => [
  RQKEY_ROOT,
  did,
  Array.from(trusted).sort(),
]

const EUROSKY_VERIFIER_LIST_CREATOR = new AtUri(
  EUROSKY_DEFAULT_VERIFIER_LIST_URI,
).host
const EUROSKY_VERIFIERS_QUERY_KEY = [
  'eurosky-default-verifiers',
  EUROSKY_DEFAULT_VERIFIER_LIST_URI,
] as const

async function fetchEuroskyVerifierDids(): Promise<string[]> {
  const client = createServiceClient(PUBLIC_BSKY_SERVICE)
  const dids: string[] = []
  const seenCursors = new Set<string>()
  let cursor: string | undefined
  do {
    const page = await client.call(app.bsky.graph.getList, {
      list: EUROSKY_DEFAULT_VERIFIER_LIST_URI,
      limit: 100,
      cursor,
    })
    dids.push(...page.items.map(item => item.subject.did))
    cursor = page.cursor
    if (
      cursor &&
      dids.length < STARTER_PACK_MAX_SIZE &&
      seenCursors.has(cursor)
    ) {
      throw new Error('Repeated cursor while fetching Eurosky verifier list')
    }
    if (cursor) seenCursors.add(cursor)
  } while (cursor && dids.length < STARTER_PACK_MAX_SIZE)
  return dids
}

type LinkedRecord = {
  link: ConstellationLink
  record: AppBskyGraphVerification.Record
}

const verificationCache = new LRU<string, any>()

export function getTrustedConstellationVerifications(
  instance: string,
  did: string,
  trusted: Set<string>,
) {
  const urip = new AtUri(did)
  const verificationLinks = constellationLinks(instance, {
    target: urip.host,
    collection: 'app.bsky.graph.verification',
    path: '.subject',
    from_dids: Array.from(trusted),
  })
  return asyncGenDedupe(
    asyncGenFilter(verificationLinks, link => trusted.has(link.did)),
    link => link.did,
  )
}

async function getDeerVerificationLinkedRecords(
  instance: string,
  did: string,
  trusted: Set<string>,
): Promise<LinkedRecord[] | undefined> {
  try {
    const trustedVerificationLinks = getTrustedConstellationVerifications(
      instance,
      did,
      trusted,
    )

    const verificationRecords = asyncGenFilter(
      asyncGenTryMap<ConstellationLink, {link: ConstellationLink; record: any}>(
        trustedVerificationLinks,
        // using try map lets us:
        // - cache the service url and verificatin record in independent lrus
        // - clear the promise from the lru on failure
        // - skip links that cause errors
        async link => {
          let service = await resolvePdsServiceUrl(link.did)

          const request = `${service}/xrpc/com.atproto.repo.getRecord?repo=${link.did}&collection=app.bsky.graph.verification&rkey=${link.rkey}`
          const record = await verificationCache.getOrTryInsertWith(
            request,
            async () => {
              const resp = (await (await fetch(request)).json()) as {
                value?: unknown
              }
              return resp.value
            },
          )
          return {link, record}
        },
        (_, e) => {
          console.error(e)
        },
      ),
      // the explicit return type shouldn't be needed...
      (d: {link: ConstellationLink; record: unknown}): d is LinkedRecord =>
        AppBskyGraphVerification.isRecord(d.record),
    )

    // Array.fromAsync will do this but not available everywhere yet
    return asyncGenCollect(verificationRecords)
  } catch (e) {
    console.error(e)
    return undefined
  }
}

function createVerificationViews(
  linkedRecords: LinkedRecord[],
  profile: AnyProfileView,
): AppBskyActorDefs.VerificationView[] {
  return linkedRecords.map(({link, record}) => ({
    issuer: link.did,
    isValid:
      (profile.displayName ?? '') === record.displayName &&
      profile.handle === record.handle,
    createdAt: record.createdAt,
    uri: asUri(link),
  }))
}

function mergeVerificationViews(
  appViewVerifications: AppBskyActorDefs.VerificationView[],
  deerVerifications: AppBskyActorDefs.VerificationView[],
) {
  const merged = new Map<string, AppBskyActorDefs.VerificationView>()

  for (const verification of appViewVerifications) {
    merged.set(verification.uri, verification)
  }

  for (const verification of deerVerifications) {
    merged.set(verification.uri, verification)
  }

  return Array.from(merged.values())
}

function createVerificationState(
  appViewVerifications: AppBskyActorDefs.VerificationView[],
  deerVerifications: AppBskyActorDefs.VerificationView[],
  profile: AnyProfileView,
  trusted: Set<string>,
  trustAppView: boolean,
): AppBskyActorDefs.VerificationState {
  const verifications = mergeVerificationViews(
    appViewVerifications,
    deerVerifications,
  )
  const appViewTrustedVerifierStatus = trustAppView
    ? profile.verification?.trustedVerifierStatus
    : undefined
  const trustedVerifierStatus = trusted.has(profile.did)
    ? 'valid'
    : (appViewTrustedVerifierStatus ?? 'none')

  return {
    verifications,
    verifiedStatus:
      verifications.length > 0
        ? verifications.findIndex(v => v.isValid) !== -1
          ? 'valid'
          : 'invalid'
        : 'none',
    trustedVerifierStatus,
  }
}

/**
 * `useDeerVerificationState` plus whether the lookup is still in flight, for
 * callers that must not act on a state that is only the appview's half.
 */
export function useDeerVerificationLookup({
  profile,
  enabled,
}: {
  profile: AnyProfileView | undefined
  enabled?: boolean
}): {
  state: AppBskyActorDefs.VerificationState | undefined
  isPending: boolean
} {
  const instance = useConstellationInstance()
  const localTrusted = useDeerVerificationTrusted()
  const trustAppView = useDeerVerificationTrustAppView()
  const euroskyDefaultVerifiers = useEuroskyDefaultVerifiers()
  const active = Boolean((enabled || euroskyDefaultVerifiers) && profile)
  const deferredEnabled = useDeferredEnable(active)

  const euroskyVerifiers = useQuery<string[]>({
    queryKey: EUROSKY_VERIFIERS_QUERY_KEY,
    queryFn: fetchEuroskyVerifierDids,
    staleTime: STALE.HOURS.ONE,
    retry: 2,
    enabled: euroskyDefaultVerifiers && !!profile,
    subscribed: euroskyDefaultVerifiers && !!profile,
  })
  const trusted = new Set(enabled ? localTrusted : undefined)
  if (euroskyDefaultVerifiers) {
    trusted.add(EUROSKY_VERIFIER_LIST_CREATOR)
    for (const did of euroskyVerifiers.data ?? []) trusted.add(did)
  }

  const linkedRecords = useQuery<LinkedRecord[] | undefined>({
    staleTime: STALE.HOURS.ONE,
    queryKey: RQKEY(profile?.did || '', trusted),
    async queryFn() {
      if (!profile) return undefined

      return await getDeerVerificationLinkedRecords(
        instance,
        profile.did,
        trusted,
      )
    },
    enabled: deferredEnabled && trusted.size > 0,
    subscribed: active && trusted.size > 0,
  })

  if (!active || profile === undefined) {
    return {state: profile?.verification, isPending: false}
  }
  const includeAppView = !enabled || trustAppView
  const deerVerifications = createVerificationViews(
    linkedRecords.data ?? [],
    profile,
  )
  const verificationState = createVerificationState(
    includeAppView ? (profile.verification?.verifications ?? []) : [],
    deerVerifications,
    profile,
    trusted,
    includeAppView,
  )

  return {
    state: verificationState,
    isPending:
      (euroskyDefaultVerifiers && euroskyVerifiers.isPending) ||
      (trusted.size > 0 && linkedRecords.isPending),
  }
}

export function useDeerVerificationState(args: {
  profile: AnyProfileView | undefined
  enabled?: boolean
}) {
  return useDeerVerificationLookup(args).state
}

/**
 * The verification state `profile` would show with the viewer's verification
 * settings, for code outside a render. Read from the same settings and cache
 * as `useDeerVerificationLookup`; `viewerDid` is the account to trust as
 * "self". Without deer verification this is the appview's own state.
 */
export async function fetchDeerVerificationState(
  queryClient: QueryClient,
  profile: AnyProfileView,
  viewerDid: string | undefined,
): Promise<AppBskyActorDefs.VerificationState | undefined> {
  const settings =
    persisted.get('deerVerification') ?? persisted.defaults.deerVerification!
  const euroskyDefaultVerifiers = settings.euroskyDefaultVerifiers ?? false
  if (!settings.enabled && !euroskyDefaultVerifiers) {
    return profile.verification
  }

  const instance =
    persisted.get('constellationInstance') ??
    persisted.defaults.constellationInstance!
  const trustAppView = settings.trustAppView ?? true
  const trusted = new Set(settings.enabled ? settings.trusted : [])
  if (settings.enabled && (settings.trustedSelf ?? true) && viewerDid) {
    trusted.add(viewerDid)
  }
  if (euroskyDefaultVerifiers) {
    trusted.add(EUROSKY_VERIFIER_LIST_CREATOR)
    try {
      const dids = await queryClient.fetchQuery({
        queryKey: EUROSKY_VERIFIERS_QUERY_KEY,
        queryFn: fetchEuroskyVerifierDids,
        staleTime: STALE.HOURS.ONE,
        retry: 2,
      })
      for (const did of dids) trusted.add(did)
    } catch {
      /* The list creator remains trusted while the list is unavailable. */
    }
  }

  const linkedRecords = await queryClient.fetchQuery<
    LinkedRecord[] | undefined
  >({
    staleTime: STALE.HOURS.ONE,
    queryKey: RQKEY(profile.did, trusted),
    queryFn: () =>
      getDeerVerificationLinkedRecords(instance, profile.did, trusted),
  })
  const includeAppView = !settings.enabled || trustAppView
  return createVerificationState(
    includeAppView ? (profile.verification?.verifications ?? []) : [],
    createVerificationViews(linkedRecords ?? [], profile),
    profile,
    trusted,
    includeAppView,
  )
}

export function useDeerVerificationProfileOverlay<V extends AnyProfileView>(
  profile: V,
): V {
  const enabled = useDeerVerificationEnabled()
  const euroskyDefaultVerifiers = useEuroskyDefaultVerifiers()
  const verificationState = useDeerVerificationState({
    profile,
    enabled,
  })

  return enabled || euroskyDefaultVerifiers
    ? {
        ...profile,
        verification: verificationState,
      }
    : profile
}

export function useMaybeDeerVerificationProfileOverlay<
  V extends AnyProfileView,
>(profile: V | undefined): V | undefined {
  const enabled = useDeerVerificationEnabled()
  const euroskyDefaultVerifiers = useEuroskyDefaultVerifiers()
  const verificationState = useDeerVerificationState({
    profile,
    enabled,
  })

  if (!profile) return undefined

  return enabled || euroskyDefaultVerifiers
    ? {
        ...profile,
        verification: verificationState,
      }
    : profile
}
