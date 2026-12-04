import {type BlobRef, type Cid} from '@atproto/lex'
import {
  AtUri,
  type DatetimeString,
  toDatetimeString,
} from '@atproto/syntax'
import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex} from '@noble/hashes/utils.js'

import {type blue} from '#/lexicons'
import {AGE_MIME_TYPE, ATPASTE_FINGER_ID, DRIVE_FINGER_ID} from './constants'
import {type DriveItem} from './types'

type UploadRecord = blue.zio.atfile.upload.Main

/**
 * The `finger` of a record written here. The Drive list shows only records
 * carrying this id or atpaste's, so a shared repo does not flood the list.
 */
function driveFinger(): blue.zio.atfile.finger.Browser & {
  $type: 'blue.zio.atfile.finger#browser'
} {
  return {
    $type: 'blue.zio.atfile.finger#browser',
    id: DRIVE_FINGER_ID,
    userAgent:
      typeof navigator !== 'undefined' && navigator.userAgent
        ? navigator.userAgent
        : 'witchsky',
  }
}

/**
 * The record that points at an already-uploaded blob.
 *
 * `checksum` is the SHA-256 of the bytes as stored (the ciphertext, when the
 * blob is encrypted), which is what atpaste writes and what any holder of the
 * blob can verify.
 */
export function buildUploadRecord({
  blob,
  name,
  mimeType,
  size,
  storedBytes,
  modifiedAt,
}: {
  blob: BlobRef
  name: string
  mimeType: string
  size: number
  storedBytes?: Uint8Array
  modifiedAt?: DatetimeString
}): UploadRecord {
  const now = toDatetimeString(new Date())
  return {
    $type: 'blue.zio.atfile.upload',
    blob,
    file: {
      name,
      mimeType,
      size,
      modifiedAt: modifiedAt ?? now,
    },
    createdAt: now,
    checksum: storedBytes
      ? {algo: 'sha-256', hash: bytesToHex(sha256(storedBytes))}
      : undefined,
    finger: driveFinger(),
  }
}

/**
 * The CID string of a blob reference, in either form it arrives in.
 *
 * A record read back as JSON carries `ref` as `{$link: '...'}`;
 * `getBlobCidString` calls `ref.toString()` and yields `[object Object]` for
 * that, so the link object is read directly. A blob lex has already parsed (a
 * fresh upload response) carries a real `Cid`, or a legacy `cid` string.
 */
export function blobCid(blob: unknown): string | undefined {
  if (!blob || typeof blob !== 'object') return undefined
  if ('$type' in blob) {
    const ref: unknown = 'ref' in blob ? blob.ref : undefined
    if (typeof ref === 'string') return ref
    if (ref && typeof ref === 'object') {
      if ('$link' in ref) {
        const link = ref.$link
        return typeof link === 'string' ? link : undefined
      }
      /*
       * A blob lex has parsed carries a `Cid`, whose declared `toString()`
       * gives the CID string. Any other object is a shape this code does not
       * know; stringifying it would yield "[object Object]" rather than a CID,
       * so it is rejected instead.
       */
      const cid = ref as Partial<Cid>
      if (typeof cid.toString !== 'function') return undefined
      const text = cid.toString()
      return text === '[object Object]' ? undefined : text
    }
    return undefined
  }
  return 'cid' in blob && typeof blob.cid === 'string' ? blob.cid : undefined
}

function recordFingerId(value: UploadRecord): string | undefined {
  const finger = value.finger
  if (!finger || typeof finger !== 'object') return undefined
  if (!('id' in finger)) return undefined
  const id = finger.id
  return typeof id === 'string' ? id : undefined
}

/**
 * The Drive item a record holds, or undefined when it is not one of ours and
 * not atpaste's, or when it points at no blob.
 *
 * `private` is not a property of the record: it is decided by the repo the
 * record was read from, so the caller sets it.
 */
export function parseUploadRecord(
  uri: string,
  value: unknown,
  {private: isPrivate}: {private: boolean},
): DriveItem | undefined {
  if (!value || typeof value !== 'object') return undefined
  const record = value as UploadRecord
  if (!record.blob) return undefined
  const fingerId = recordFingerId(record)
  if (fingerId !== DRIVE_FINGER_ID && fingerId !== ATPASTE_FINGER_ID) {
    return undefined
  }
  let rkey: string
  try {
    rkey = new AtUri(uri).rkey
  } catch {
    return undefined
  }
  if (!rkey) return undefined
  const cid = blobCid(record.blob)
  if (!cid) return undefined
  const mimeType = record.file?.mimeType ?? 'application/octet-stream'
  return {
    rkey,
    uri,
    cid,
    name: record.file?.name ?? rkey,
    mimeType,
    size: record.file?.size ?? 0,
    createdAt: record.createdAt ?? record.file?.modifiedAt ?? '',
    encrypted: mimeType === AGE_MIME_TYPE,
    private: isPrivate,
    blob: record.blob,
  }
}
