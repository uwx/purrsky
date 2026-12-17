import {type Client, type LexValue, type TypedBlobRef} from '@atproto/lex'
import {AtUri} from '@atproto/syntax'
import {
  type BlobRef,
  type MaslHeaders,
  type StoredMasl,
  type StoredResourceEntry,
  uploadedBlobRef,
  verifyUploadedBlob,
} from '@dasl/tile-lexicon'
import {recordCid} from '@dasl/tile-loader/at'
import {t} from '@lingui/core/macro'
import {sha256} from 'js-sha256'
import {CID} from 'multiformats/cid'
import * as digest from 'multiformats/hashes/digest'

import {uploadBlob} from '#/lib/api/upload-blob'
import {createLimit} from '#/lib/async/limit'
import {com} from '#/lexicons'
import {TILE_COLLECTION} from './constants'
import {type TileRef} from './record'

/**
 * The reference tile loader's per-resource limit (`resourceBytes` in
 * @dasl/tile-loader's DEFAULT_LIMITS).
 */
export const TILE_RESOURCE_MAX_BYTES = 10 * 1024 * 1024

/** The reference loader's limit on all resources together (`tileBytes`). */
export const TILE_TOTAL_MAX_BYTES = 25 * 1024 * 1024

/** How many blobs of a tile are uploaded at once. */
const UPLOAD_CONCURRENCY = 4

export type TileResourceInput = {
  bytes: Uint8Array
  headers?: MaslHeaders
}

export type TileInput = {
  /** MASL metadata; `resources` is filled in from the resource map. */
  manifest: Omit<StoredMasl, 'resources'>
  resources: Record<string, TileResourceInput>
}

export type PublishedTile = {
  ref: TileRef
  /** The MASL as written: resource entries now hold the PDS's blob refs. */
  manifest: StoredMasl
}

export class TileTooLargeError extends Error {
  constructor() {
    super(t`This game is too large to publish as a mini.`)
    this.name = 'TileTooLargeError'
  }
}

type PreparedResource = {
  path: string
  bytes: Uint8Array
  /** The CID of `bytes`. */
  cid: string
  headers: MaslHeaders
  src?: BlobRef
}

/**
 * Publishes a tile: uploads every resource as a blob of the signed-in account's
 * PDS and writes the `ing.dasl.masl` record that names them.
 *
 * Resources are uploaded as `application/octet-stream` (the spec's appendix),
 * and the PDS's own blob reference is what the record carries, after checking
 * that it names the bytes we uploaded. The record's `cid` is the DRISL CID of
 * the MASL, computed here rather than taken from a server.
 *
 * Bodies are stored exactly as given. A caller that needs to fit a large file
 * under the loader's per-resource limit has to compress it itself and decode it
 * in the tile: a browser does not decode `content-encoding` on a response a
 * service worker made.
 */
export async function publishTile(
  pdsClient: Client,
  input: TileInput,
): Promise<PublishedTile> {
  const did = pdsClient.assertDid
  const prepared: PreparedResource[] = Object.entries(input.resources).map(([path, resource]) => {
    const {bytes, headers = {}} = resource
    if (bytes.length > TILE_RESOURCE_MAX_BYTES) throw new TileTooLargeError()
    return {path, bytes, cid: blobCid(bytes), headers: {...headers}}
  })

  const byCid = new Map<string, Uint8Array>()
  for (const resource of prepared) byCid.set(resource.cid, resource.bytes)
  const total = [...byCid.values()].reduce((sum, bytes) => sum + bytes.length, 0)
  if (total > TILE_TOTAL_MAX_BYTES) throw new TileTooLargeError()

  const limit = createLimit(UPLOAD_CONCURRENCY)
  const uploaded = new Map<string, Promise<BlobRef>>()
  await Promise.all(
    prepared.map(resource =>
      limit(async () => {
        let pending = uploaded.get(resource.cid)
        if (!pending) {
          pending = uploadResource(pdsClient, resource.bytes).then(ref =>
            verifyUploadedBlob(
              resource.path,
              {
                $type: 'blob',
                ref: {$link: resource.cid},
                mimeType: 'application/octet-stream',
                size: resource.bytes.length,
              },
              ref,
            ),
          )
          uploaded.set(resource.cid, pending)
        }
        resource.src = await pending
      }),
    ),
  )

  const resources: Record<string, StoredResourceEntry> = {}
  for (const resource of prepared) {
    resources[resource.path] = {
      ...resource.headers,
      src: resource.src!,
    }
  }
  const manifest: StoredMasl = {...input.manifest, resources}
  const cid = await recordCid(manifest)
  const createdAt = new Date().toISOString()
  const res = await pdsClient.call(com.atproto.repo.createRecord, {
    repo: did,
    collection: TILE_COLLECTION,
    record: {
      $type: TILE_COLLECTION,
      cid,
      // A MASL is plain JSON, but its interface has no lex index signature.
      tile: manifest as unknown as LexValue,
      createdAt,
    },
  })
  return {
    ref: {uri: res.uri, cid: res.cid},
    manifest,
  }
}

/**
 * Deletes a tile this client wrote, after its post failed to be written. Not
 * after an ambiguous failure: the post may have landed.
 */
export async function deleteTile(
  pdsClient: Client,
  ref: TileRef,
): Promise<void> {
  const {rkey} = new AtUri(ref.uri)
  await pdsClient.call(com.atproto.repo.deleteRecord, {
    repo: pdsClient.assertDid,
    collection: TILE_COLLECTION,
    rkey,
  })
}

function uploadResource(client: Client, bytes: Uint8Array): Promise<BlobRef> {
  return uploadBlob(
    client,
    new Blob([bytes as BlobPart]),
    'application/octet-stream',
  ).then(({blob}) => {
    // An upload answers the typed form; the legacy one only comes from records.
    const typed = blob as TypedBlobRef
    return uploadedBlobRef({
      ref: typed.ref,
      mimeType: typed.mimeType,
      size: typed.size,
    })
  })
}

/** A raw (0x55) SHA-256 CID, the CID of a blob's bytes. */
export function blobCid(bytes: Uint8Array): string {
  return CID.createV1(
    0x55,
    digest.create(0x12, Uint8Array.from(sha256.array(bytes))),
  ).toString()
}
