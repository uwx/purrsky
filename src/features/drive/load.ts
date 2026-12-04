import {type Client} from '@atproto/lex'
import {type DidString, isValidDid} from '@atproto/syntax'

import {resolvePdsServiceUrl} from '#/state/queries/resolve-identity'
import {UPLOAD_COLLECTION} from './constants'
import {parseUploadRecord} from './records'
import {openDriveSpace} from './space'
import {type DriveItem} from './types'

/** A Drive item with its bytes, as the viewer needs them. */
export type LoadedDriveItem = {
  item: DriveItem
  bytes: Uint8Array
}

/**
 * Reads a Drive item and its blob.
 *
 * The two repos are different: a public item is an ordinary record in the
 * author's repo, readable by anyone from their PDS; a private item lives in the
 * author's repo *inside* the Drive space, which is only reachable through the
 * space client and only by an account with access to it. So the caller says
 * which, and the reads go to the matching place.
 */
export async function loadDriveItem({
  client,
  did,
  rkey,
  private: isPrivate,
}: {
  client: Client
  did: DidString
  rkey: string
  private: boolean
}): Promise<LoadedDriveItem> {
  if (isPrivate) {
    const space = await openDriveSpace(client)
    if (!space) throw new Error('The Drive space is gone')
    const record = await space.getRecord(UPLOAD_COLLECTION, rkey, {
      repo: did,
    })
    const item = parseUploadRecord(record.body.uri, record.body.value, {
      private: true,
    })
    if (!item) throw new Error('This link is not a Drive file.')
    const blob = await space.getBlob({repo: did, cid: item.cid})
    return {item, bytes: toBytes(blob.body)}
  }

  /* Public: the author's own PDS serves both the record and the blob. */
  if (!isValidDid(did)) throw new Error('This link names no account.')
  const pdsUrl = await resolvePdsServiceUrl(did)
  if (!pdsUrl) throw new Error("The author's server could not be found.")
  const recordUrl = new URL('/xrpc/com.atproto.repo.getRecord', pdsUrl)
  recordUrl.searchParams.set('repo', did)
  recordUrl.searchParams.set('collection', UPLOAD_COLLECTION)
  recordUrl.searchParams.set('rkey', rkey)
  const recordResponse = await fetch(recordUrl.toString())
  if (!recordResponse.ok) throw new Error('This file could not be found.')
  const record = (await recordResponse.json()) as {uri: string; value: unknown}
  const item = parseUploadRecord(record.uri, record.value, {private: false})
  if (!item) throw new Error('This link is not a Drive file.')

  const blobUrl = new URL('/xrpc/com.atproto.sync.getBlob', pdsUrl)
  blobUrl.searchParams.set('did', did)
  blobUrl.searchParams.set('cid', item.cid)
  const blobResponse = await fetch(blobUrl.toString())
  if (!blobResponse.ok) throw new Error('The file could not be downloaded.')
  return {item, bytes: new Uint8Array(await blobResponse.arrayBuffer())}
}

/** A blob body is binary; lex may hand it back as bytes already. */
function toBytes(body: unknown): Uint8Array {
  if (body instanceof Uint8Array) return body
  if (body instanceof ArrayBuffer) return new Uint8Array(body)
  throw new Error('The blob could not be read.')
}
