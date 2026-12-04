import {uploadPaste} from './upload'

jest.mock('./crypto/age', () => ({
  generatePassphrase: () => 'passphrase',
  encrypt: (data: Uint8Array) => Promise.resolve(data),
}))

jest.mock('#/lib/api', () => ({
  uploadBlob: jest.fn(() =>
    Promise.resolve({
      blob: {
        $type: 'blob',
        ref: {toString: () => 'bafkreiblob'},
        mimeType: 'application/zlib',
        size: 1,
      },
    }),
  ),
}))

const mockOpenSpace = jest.fn()
const mockCreateSpace = jest.fn()
jest.mock('./space', () => ({
  openDriveSpace: (...args: unknown[]) => mockOpenSpace(...args),
  createDriveSpace: (...args: unknown[]) => mockCreateSpace(...args),
}))

const URI = 'at://did:plc:abc/blue.zio.atfile.upload/3k2'

describe('uploadPaste destinations', () => {
  const publicCreate = jest.fn()
  const spaceCreate = jest.fn()
  const client = {
    assertDid: 'did:plc:abc',
    agent: {},
    call: publicCreate,
  } as never

  beforeEach(() => {
    jest.clearAllMocks()
    publicCreate.mockResolvedValue({uri: URI, cid: 'bafyrecord'})
    spaceCreate.mockResolvedValue({body: {uri: URI, cid: 'bafyrecord'}})
    mockOpenSpace.mockResolvedValue({createRecord: spaceCreate})
    mockCreateSpace.mockResolvedValue({createRecord: spaceCreate})
  })

  it('stores a public paste in the public repo', async () => {
    const result = await uploadPaste({
      client,
      text: 'hello',
      name: 'paste.md',
      encrypted: false,
      private: false,
    })
    expect(result.item.private).toBe(false)
    expect(publicCreate).toHaveBeenCalled()
    expect(spaceCreate).not.toHaveBeenCalled()
  })

  /*
   * The bug this file exists for: a paste created in the private tab was
   * stored publicly unless it was also encrypted.
   */
  it('stores a private paste in the space, without being encrypted', async () => {
    const result = await uploadPaste({
      client,
      text: 'hello',
      name: 'paste.md',
      encrypted: false,
      private: true,
    })
    expect(result.item.private).toBe(true)
    expect(spaceCreate).toHaveBeenCalled()
    expect(publicCreate).not.toHaveBeenCalled()
  })

  it('stores a private and encrypted paste in the space', async () => {
    const result = await uploadPaste({
      client,
      text: 'hello',
      name: 'paste.md',
      encrypted: true,
      private: true,
    })
    expect(result.item.private).toBe(true)
    expect(result.item.encrypted).toBe(true)
    expect(spaceCreate).toHaveBeenCalled()
    expect(publicCreate).not.toHaveBeenCalled()
  })

  it('creates the space on the first private paste', async () => {
    mockOpenSpace.mockResolvedValue(null)
    const result = await uploadPaste({
      client,
      text: 'hello',
      name: 'paste.md',
      encrypted: false,
      private: true,
    })
    expect(mockCreateSpace).toHaveBeenCalled()
    expect(result.item.private).toBe(true)
  })
})
