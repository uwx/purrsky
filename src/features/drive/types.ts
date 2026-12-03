import {type BlobRef} from '@atproto/lex'

/**
 * One file or paste in the Drive: a `blue.zio.atfile.upload` record, read
 * either from the account's own repo (public) or from its repo inside the
 * Drive space (private).
 */
export type DriveItem = {
  /** The record key, the same in both repos. */
  rkey: string
  /** The record's at-URI, in the repo it was read from. */
  uri: string
  cid: string
  name: string
  mimeType: string
  size: number
  /** When the record was written, ISO 8601. */
  createdAt: string
  /** Whether the blob is age-encrypted (`mimeType === AGE_MIME_TYPE`). */
  encrypted: boolean
  /** Whether the record was read from the Drive space rather than the repo. */
  private: boolean
  blob: BlobRef
}

/** A file the user picked, before it is read or uploaded. */
export type PickedFile = {
  uri: string
  name: string
  mimeType: string
  size: number
}

/** Whether a mime type is a paste, which the viewer renders as text. */
export function isPasteMimeType(mimeType: string): boolean {
  return mimeType === ZLIB_MIME_TYPE || mimeType === AGE_MIME_TYPE
}

export const ZLIB_MIME_TYPE = 'application/zlib'
export const AGE_MIME_TYPE = 'application/vnd.age'
