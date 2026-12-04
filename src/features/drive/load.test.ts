import {type Client} from '@atproto/lex'
import {type DidString} from '@atproto/syntax'

import {DRIVE_FINGER_ID} from './constants'
import {loadDriveItem} from './load'

jest.mock('./space', () => ({
  openDriveSpace: jest.fn(),
}))

jest.mock('#/state/queries/resolve-identity', () => ({
  resolvePdsServiceUrl: jest.fn(() => Promise.resolve('https://pds.example.com')),
}))

const {openDriveSpace} = jest.requireMock('./space') as {
  openDriveSpace: jest.Mock
}

const DID: DidString = 'did:plc:abcdefghijklmnopqrstuvwx'

/** A record as the PDS serves it: the blob ref is a `{$link}`, not a `Cid`. */
const record = {
  uri: `at://${DID}/blue.zio.atfile.upload/3k2`,
  value: {
    $type: 'blue.zio.atfile.upload',
    blob: {
      $type: 'blob',
      ref: { $link: 'bafkreibm6jg3ux5qumhcn2b3flc3tyu6dmlb4xa7u5bf44yegnrjhc4yeq' },
      mimeType: 'application/zlib',
      size: 5,
    },
    file: { name: 'paste.md', mimeType: 'application/zlib', size: 5 },
    finger: { $type: 'blue.zio.atfile.finger#browser', id: DRIVE_FINGER_ID },
  },
}

describe('loadDriveItem', () => {
  const client = {} as Client
  const originalFetch = global.fetch

  afterEach(() => {
    global.fetch = originalFetch
    jest.clearAllMocks()
  })

  it('reads a public item from the author PDS, needing no space', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    const calls: string[] = []
    global.fetch = jest.fn((url: string) => {
      calls.push(url)
      if (url.includes('repo.getRecord')) {
        return Promise.resolve({ok: true, json: () => Promise.resolve(record)})
      }
      if (url.includes('sync.getBlob')) {
        return Promise.resolve({
          ok: true,
          arrayBuffer: () => Promise.resolve(bytes.buffer),
        })
      }
      return Promise.reject(new Error(`unexpected ${url}`))
    }) as never

    const loaded = await loadDriveItem({
      client,
      did: DID,
      rkey: '3k2',
      private: false,
    })

    expect(loaded.item.name).toBe('paste.md')
    expect(loaded.item.private).toBe(false)
    // The CID must be the real one, never the stringified link object.
    expect(loaded.item.cid).toBe(
      'bafkreibm6jg3ux5qumhcn2b3flc3tyu6dmlb4xa7u5bf44yegnrjhc4yeq',
    )
    expect(calls.some(url => url.includes('%5Bobject%20Object%5D'))).toBe(false)
    expect(loaded.bytes).toEqual(bytes)
    expect(openDriveSpace).not.toHaveBeenCalled()
  })

  it('reads a private item through the space, not the public repo', async () => {
    const bytes = new Uint8Array([9, 9])
    const fetchSpy = jest.fn()
    global.fetch = fetchSpy as never
    openDriveSpace.mockResolvedValue({
      getRecord: jest.fn(() => Promise.resolve({body: record})),
      getBlob: jest.fn(() => Promise.resolve({body: bytes})),
    })

    const loaded = await loadDriveItem({
      client,
      did: DID,
      rkey: '3k2',
      private: true,
    })

    expect(loaded.item.private).toBe(true)
    expect(loaded.bytes).toEqual(bytes)
    // Nothing is fetched from the public PDS for a private item.
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('fails clearly when the space is gone', async () => {
    openDriveSpace.mockResolvedValue(null)
    await expect(
      loadDriveItem({
        client,
        did: DID,
        rkey: '3k2',
        private: true,
      }),
    ).rejects.toThrow('The Drive space is gone')
  })
})
