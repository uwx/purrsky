import {type Client} from '@atproto/lex'

import {uploadBlob} from '#/lib/api'
import {com} from '#/lexicons'
import {AGE_MIME_TYPE, UPLOAD_COLLECTION, ZLIB_MIME_TYPE} from './constants'
import {encrypt, generatePassphrase} from './crypto/age'
import {encodePaste} from './paste'
import {buildUploadRecord, parseUploadRecord} from './records'
import {createDriveSpace, openDriveSpace} from './space'
import {type DriveItem} from './types'

export type UploadResult = {
  item: DriveItem
  /** Present only for a newly encrypted item: shown once, then in the link. */
  passphrase?: string
}

type UploadOptions = {
  /** Store in the Drive space instead of the account's public repo. */
  private?: boolean
}

/**
 * Uploads a blob and writes the record that points at it. The blob goes to the
 * account's own PDS either way: a space record's blob is a blob of the
 * account's repo, and Spaces only govern who may read the record.
 */
async function writeUpload({
  client,
  bytes,
  name,
  mimeType,
  options,
  passphrase,
}: {
  client: Client
  bytes: Uint8Array
  name: string
  mimeType: string
  options: UploadOptions
  passphrase?: string
}): Promise<UploadResult> {
  const {blob} = await uploadBlob(
    client,
    new Blob([new Uint8Array(bytes)], {type: mimeType}),
    mimeType,
  )
  const record = buildUploadRecord({
    blob,
    name,
    mimeType,
    size: bytes.length,
    storedBytes: bytes,
  })

  let item: DriveItem | undefined
  if (options.private) {
    /*
     * The space is created on first use: a PDS without Spaces throws
     * SpacesUnavailableError here, which the caller surfaces as the notice.
     */
    const space =
      (await openDriveSpace(client)) ?? (await createDriveSpace(client))
    const written = await space.createRecord(record)
    item = parseUploadRecord(written.body.uri, record, {private: true})
  } else {
    const written = await client.call(com.atproto.repo.createRecord, {
      repo: client.assertDid,
      collection: UPLOAD_COLLECTION,
      record,
    })
    item = parseUploadRecord(written.uri, record, {private: false})
  }
  if (!item) throw new Error('The record could not be read back')
  return {item, passphrase}
}

/**
 * Uploads a picked file. When `encrypted`, the bytes are age-encrypted with a
 * fresh passphrase and the returned item is labelled with the age mime type,
 * so other clients know to ask for the passphrase.
 */
export async function uploadFile({
  client,
  file,
  bytes,
  encrypted,
  private: isPrivate,
}: {
  client: Client
  file: {name: string; mimeType: string}
  bytes: Uint8Array
  encrypted: boolean
  private?: boolean
}): Promise<UploadResult> {
  const passphrase = encrypted ? generatePassphrase() : undefined
  const stored = passphrase ? await encrypt(bytes, passphrase) : bytes
  return writeUpload({
    client,
    bytes: stored,
    name: file.name,
    mimeType: passphrase ? AGE_MIME_TYPE : file.mimeType,
    options: {private: isPrivate},
    passphrase,
  })
}

/**
 * Stores text as a paste: zlib-compressed, and age-encrypted when asked. The
 * name is the record's own key, as atpaste names its pastes.
 */
export async function uploadPaste({
  client,
  text,
  name,
  encrypted,
  private: isPrivate,
}: {
  client: Client
  text: string
  name: string
  encrypted: boolean
  private?: boolean
}): Promise<UploadResult> {
  const passphrase = encrypted ? generatePassphrase() : undefined
  const bytes = await encodePaste({text, encrypted, passphrase})
  return writeUpload({
    client,
    bytes,
    name,
    mimeType: encrypted ? AGE_MIME_TYPE : ZLIB_MIME_TYPE,
    options: {private: isPrivate},
    passphrase,
  })
}

