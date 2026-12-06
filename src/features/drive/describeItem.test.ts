import {describeItem} from './format'
import {type DriveItem} from './types'

const item = (overrides: Partial<DriveItem> = {}): DriveItem =>
  ({
    rkey: '3k2',
    uri: 'at://did:plc:author/blue.zio.atfile.upload/3k2',
    cid: 'bafyblob',
    name: 'notes.md',
    mimeType: 'application/zlib',
    size: 12,
    createdAt: '2026-01-02T03:04:05.000Z',
    encrypted: false,
    private: false,
    blob: {},
    ...overrides,
  }) as DriveItem

/** The tag `l` would return, as a plain string. */
const tag = (strings: TemplateStringsArray) => strings[0]

describe('describeItem', () => {
  it('describes an unencrypted paste', () => {
    expect(describeItem(item(), tag)).toBe('Paste')
  })

  it('describes an encrypted paste', () => {
    // parseUploadRecord derives `encrypted` from the mime type, so both move
    // together; a fixture with only one of them set is not a real record.
    const encrypted = item({
      mimeType: 'application/vnd.age',
      encrypted: true,
    })
    expect(describeItem(encrypted, tag)).toBe('Encrypted paste')
  })

  it('reports a file by mime type and size', () => {
    expect(
      describeItem(item({mimeType: 'image/png', size: 2048}), tag),
    ).toBe('image/png · 2.0 KB')
  })
})
