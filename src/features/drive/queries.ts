import {type Client} from '@atproto/lex'
import {type DidString} from '@atproto/syntax'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'

import {STALE} from '#/state/queries'
import {createQueryKey} from '#/state/queries/util'
import {usePdsClient, useSession} from '#/state/session'
import {com} from '#/lexicons'
import {UPLOAD_COLLECTION} from './constants'
import {parseUploadRecord} from './records'
import {forgetDriveSpace, openDriveSpace} from './space'
import {type DriveItem} from './types'

export const RQKEY_DRIVE_ROOT = 'drive'

export type DriveKind = 'public' | 'private'

/** More than a Drive list should hold, and enough to stop a runaway page. */
const MAX_ITEMS = 500

function driveQueryKey(did: string | undefined, kind: DriveKind) {
  return createQueryKey(RQKEY_DRIVE_ROOT, {did: did ?? '', kind})
}

async function fetchPublicItems(client: Client): Promise<DriveItem[]> {
  const did = client.assertDid
  const items: DriveItem[] = []
  let cursor: string | undefined
  do {
    const page = await client.call(com.atproto.repo.listRecords, {
      repo: did,
      collection: UPLOAD_COLLECTION,
      limit: 100,
      cursor,
    })
    for (const record of page.records) {
      const item = parseUploadRecord(record.uri, record.value, {private: false})
      if (item) items.push(item)
    }
    cursor = page.records.length > 0 ? page.cursor : undefined
  } while (cursor && items.length < MAX_ITEMS)
  return items
}

async function fetchPrivateItems(client: Client): Promise<DriveItem[]> {
  const space = await openDriveSpace(client)
  // A space is created on the first private upload; an empty list is not an error.
  if (!space) return []
  const items: DriveItem[] = []
  for await (const record of space.listAll(UPLOAD_COLLECTION, {
    repo: client.assertDid,
  })) {
    if (!record.valid) continue
    const uri = spaceRecordUri(client.assertDid, record.rkey)
    const item = parseUploadRecord(uri, record.value, {private: true})
    if (item) items.push(item)
  }
  return items
}

function spaceRecordUri(did: DidString, rkey: string): string {
  return `at://${did}/${UPLOAD_COLLECTION}/${rkey}`
}

/**
 * The account's public records, or the ones in its Drive space. Both sort
 * newest first. `SpacesUnavailableError` is passed through: the screen turns it
 * into the "no Spaces here" notice.
 */
export function useDriveItemsQuery({kind}: {kind: DriveKind}) {
  const pdsClient = usePdsClient()
  const {currentAccount} = useSession()
  const did = currentAccount?.did
  return useQuery<DriveItem[]>({
    queryKey: driveQueryKey(did, kind),
    queryFn: async () => {
      const items =
        kind === 'private'
          ? await fetchPrivateItems(pdsClient)
          : await fetchPublicItems(pdsClient)
      return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },
    enabled: !!did,
    staleTime: STALE.MINUTES.ONE,
    retry: false,
  })
}

/** The at-URI of a Drive item, in the repo it was read from. */
export function driveItemUri(item: DriveItem): string {
  return item.uri
}

/**
 * Deletes a record from the repo it lives in and drops it from both lists,
 * since an item is only ever in one of them.
 */
export function useDeleteDriveItemMutation() {
  const pdsClient = usePdsClient()
  const queryClient = useQueryClient()
  const {currentAccount} = useSession()
  const did = currentAccount?.did

  return useMutation<void, Error, {item: DriveItem}>({
    mutationFn: async ({item}) => {
      if (!did) throw new Error('Not signed in')
      if (item.private) {
        const space = await openDriveSpace(pdsClient)
        if (!space) throw new Error('The Drive space is gone')
        await space.deleteRecord(UPLOAD_COLLECTION, item.rkey)
      } else {
        await pdsClient.call(com.atproto.repo.deleteRecord, {
          repo: did,
          collection: UPLOAD_COLLECTION,
          rkey: item.rkey,
        })
      }
    },
    onSuccess: (_data, {item}) => {
      const kind: DriveKind = item.private ? 'private' : 'public'
      queryClient.setQueryData<DriveItem[]>(
        driveQueryKey(did, kind),
        old => old?.filter(entry => entry.rkey !== item.rkey) ?? old,
      )
    },
  })
}

/**
 * Adds an uploaded item to the list it belongs to, and invalidates the other,
 * which a new upload can only affect by being in it.
 */
export function useAddDriveItem() {
  const queryClient = useQueryClient()
  const {currentAccount} = useSession()
  const did = currentAccount?.did
  return (item: DriveItem) => {
    const kind: DriveKind = item.private ? 'private' : 'public'
    queryClient.setQueryData<DriveItem[]>(
      driveQueryKey(did, kind),
      old => [item, ...(old ?? [])],
    )
    void queryClient.invalidateQueries({
      queryKey: driveQueryKey(did, kind === 'public' ? 'private' : 'public'),
    })
  }
}

/** Clears the cached space, after it is created or the account changes. */
export function useForgetDriveSpace() {
  const {currentAccount} = useSession()
  return () => forgetDriveSpace(currentAccount?.did)
}
