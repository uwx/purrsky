import {type Client} from '@atproto/lex'
import {CID} from 'multiformats/cid'

import {type UploadBlobResult} from '#/lib/api/upload-blob'
import {uploadBlob} from '#/lib/api/upload-blob'
import {com} from '#/lexicons'
import {blobCid, publishTile, TileTooLargeError} from './publish'

// The app stubs multiformats' CID globally; these tests need the real one.
jest.unmock('multiformats/cid')
jest.mock('#/lib/api/upload-blob', () => ({uploadBlob: jest.fn()}))
// The CID of a manifest is the tile loader's own DRISL hashing, tested there.
jest.mock('@dasl/tile-loader/at', () => ({
  recordCid: jest.fn(() => Promise.resolve('bafymanifest')),
}))

const DID = 'did:plc:author'
const RECORD_URI = `at://${DID}/ing.dasl.masl/3abc`
const RECORD_CID = 'bafyrecord'

type CreateRecordParams = {
  repo: string
  collection: string
  record: {
    $type: string
    cid: string
    tile: {resources: Record<string, unknown>}
    createdAt: string
  }
}

function client() {
  const call = jest.fn(
    (method: unknown, _params: CreateRecordParams): Promise<unknown> => {
      if (method === com.atproto.repo.createRecord) {
        return Promise.resolve({uri: RECORD_URI, cid: RECORD_CID})
      }
      return Promise.reject(new Error('unexpected call'))
    },
  )
  return {client: {assertDid: DID, call} as unknown as Client, call}
}

beforeEach(() => {
  jest.mocked(uploadBlob).mockReset()
  jest.mocked(uploadBlob).mockImplementation((_client, input, encoding) => {
    return (input as Blob).arrayBuffer().then(bytes => {
      const array = new Uint8Array(bytes)
      return {
        blob: {
          $type: 'blob',
          ref: CID.parse(blobCid(array)),
          mimeType: encoding ?? 'application/octet-stream',
          size: array.length,
        },
      } as unknown as UploadBlobResult
    })
  })
})

it('writes a MASL record whose resources are the PDS blob refs', async () => {
  const {client: pdsClient, call} = client()
  const html = new TextEncoder().encode('<p>hi</p>')
  const shared = new TextEncoder().encode('same bytes')

  const {ref, manifest} = await publishTile(pdsClient, {
    manifest: {name: 'A game'},
    resources: {
      '/': {bytes: html, headers: {'content-type': 'text/html'}},
      '/a.js': {bytes: shared, headers: {'content-type': 'text/javascript'}},
      '/b.js': {bytes: shared, headers: {'content-type': 'text/javascript'}},
    },
  })

  expect(ref).toEqual({uri: RECORD_URI, cid: RECORD_CID})
  // The same bytes at two paths are one upload.
  expect(uploadBlob).toHaveBeenCalledTimes(2)
  expect(uploadBlob).toHaveBeenCalledWith(
    pdsClient,
    expect.any(Blob),
    'application/octet-stream',
  )
  expect(manifest.resources['/']['content-type']).toBe('text/html')
  expect(manifest.resources['/a.js'].src).toEqual(
    manifest.resources['/b.js'].src,
  )

  const params = call.mock.calls[0][1]
  expect(params.repo).toBe(DID)
  expect(params.collection).toBe('ing.dasl.masl')
  expect(params.record.$type).toBe('ing.dasl.masl')
  expect(params.record.tile).toEqual(manifest)
  expect(params.record.cid).toBe('bafymanifest')
  expect(typeof params.record.createdAt).toBe('string')
})

it('refuses a resource over the loader limit', async () => {
  const big = new Uint8Array(10 * 1024 * 1024 + 1)
  const {client: pdsClient} = client()
  await expect(
    publishTile(pdsClient, {
      manifest: {name: 'Big'},
      resources: {'/big.wasm': {bytes: big}},
    }),
  ).rejects.toThrow(TileTooLargeError)
  expect(uploadBlob).not.toHaveBeenCalled()
})

it('refuses a PDS blob ref that does not name the uploaded bytes', async () => {
  jest.mocked(uploadBlob).mockResolvedValueOnce({
    blob: {
      $type: 'blob',
      ref: CID.parse(
        'bafkreifzjut3te2nhyekklss27nh3k72ysco7y32koao5eei66wof36n5e',
      ),
      mimeType: 'application/octet-stream',
      size: 3,
    },
  } as unknown as UploadBlobResult)

  await expect(
    publishTile(client().client, {
      manifest: {name: 'Bad'},
      resources: {'/': {bytes: new TextEncoder().encode('hi')}},
    }),
  ).rejects.toThrow(/does not match/)
})
