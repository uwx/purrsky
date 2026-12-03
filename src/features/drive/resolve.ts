import {type Client} from '@atproto/lex'
import {
  type AtIdentifierString,
  type AtUriString,
  type HandleString,
} from '@atproto/syntax'

import {com} from '#/lexicons'
import {AGE_MIME_TYPE, UPLOAD_COLLECTION, ZLIB_MIME_TYPE} from './constants'
import {type DriveLink} from './links'
import {decodePaste} from './paste'

type DriveCard = {
  type: 'external'
  uri: string
  title: string
  description: string
  thumb: undefined
  associatedRefs?: {uri: AtUriString; cid: string}[]
}

/**
 * The card a Drive link makes in a post: the file's name, and for a public
 * unencrypted paste, the first line of its text. Nothing is read for an
 * encrypted or private item, so an encrypted paste's card never leaks what it
 * holds: its description names the size class instead.
 *
 * Every failure is thrown, and the caller falls back to the page's own Open
 * Graph data, the same way themes and packs do.
 */
export async function resolveDriveExternal(
  appviewClient: Client,
  uri: string,
  route: DriveLink,
): Promise<DriveCard> {
  const did = await resolveActor(appviewClient, route.name)
  const record = await appviewClient.call(com.atproto.repo.getRecord, {
    repo: did,
    collection: UPLOAD_COLLECTION,
    rkey: route.rkey,
  })
  const value = record.value as {
    blob?: unknown
    file?: {name?: string; mimeType?: string; size?: number}
    finger?: {id?: string}
  }
  if (!value?.blob) throw new Error('Not a Drive file')
  const mimeType = value.file?.mimeType ?? 'application/octet-stream'
  const name = value.file?.name ?? route.rkey
  const size = value.file?.size ?? 0
  const isPaste = mimeType === ZLIB_MIME_TYPE || mimeType === AGE_MIME_TYPE
  const encrypted = mimeType === AGE_MIME_TYPE

  let description: string
  if (isPaste && !encrypted) {
    description = await describePublicPaste(did, value.blob, mimeType)
  } else if (encrypted) {
    description = `Encrypted paste · ${formatSize(size)}`
  } else if (isPaste) {
    description = `Paste · ${formatSize(size)}`
  } else {
    description = `${mimeType} · ${formatSize(size)}`
  }

  return {
    type: 'external',
    uri,
    title: name,
    description,
    thumb: undefined,
    associatedRefs: record.cid
      ? [{uri: record.uri, cid: record.cid}]
      : undefined,
  }
}

/** The DID a link's author names, resolving it when the link used a handle. */
async function resolveActor(
  appviewClient: Client,
  handleOrDid: string,
): Promise<AtIdentifierString> {
  if (handleOrDid.startsWith('did:')) return handleOrDid as AtIdentifierString
  const resolved = await appviewClient.call(
    com.atproto.identity.resolveHandle,
    {handle: handleOrDid as HandleString},
  )
  return resolved.did
}

/**
 * The first line of a public, unencrypted paste. Reading the blob needs no
 * auth: it is the author's own public repo blob.
 */
async function describePublicPaste(
  did: string,
  blob: unknown,
  mimeType: string,
): Promise<string> {
  const cid = blobCid(blob)
  if (!cid) throw new Error('Not a blob')
  const pdsUrl = await resolvePds(did)
  const url = new URL('/xrpc/com.atproto.sync.getBlob', pdsUrl)
  url.searchParams.set('did', did)
  url.searchParams.set('cid', cid)
  const response = await fetch(url.toString())
  if (!response.ok) throw new Error('Blob unavailable')
  const bytes = new Uint8Array(await response.arrayBuffer())
  const text = await decodePaste({bytes, encrypted: false, passphrase: undefined})
  const line = text.trim().split('\n', 1)[0] ?? ''
  return mimeType === ZLIB_MIME_TYPE && line.length === 0
    ? 'Paste'
    : line.slice(0, 140)
}

function blobCid(blob: unknown): string | undefined {
  if (!blob || typeof blob !== 'object') return undefined
  if ('ref' in blob) {
    const ref = blob.ref
    if (typeof ref === 'string') return ref
    if (ref && typeof ref === 'object' && '$link' in ref) {
      return String(ref.$link)
    }
  }
  if ('cid' in blob && typeof blob.cid === 'string') return blob.cid
  return undefined
}

async function resolvePds(did: string): Promise<string> {
  const plc = `https://plc.directory/${encodeURIComponent(did)}`
  const response = await fetch(plc)
  if (!response.ok) throw new Error('DID document not found')
  const doc = (await response.json()) as {
    service?: {id: string; serviceEndpoint: string}[]
  }
  const pds = doc.service?.find(service =>
    service.id.endsWith('#atproto_pds'),
  )?.serviceEndpoint
  if (!pds) throw new Error('PDS not found')
  return pds
}

function formatSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}
