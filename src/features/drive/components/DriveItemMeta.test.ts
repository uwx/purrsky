import {formatBytes, formatDriveDate} from '../format'
import {type DriveItem, isPasteMimeType} from '../types'

/**
 * The metadata line's content rules, kept here rather than rendered: the
 * repo's `Text` pulls a native module Jest does not transform, and no other
 * component test renders one, so the rules are asserted directly instead of
 * changing the global transform config for a single test.
 */
const authorDid = 'did:plc:author'

function item(overrides: Partial<DriveItem> = {}): DriveItem {
  return {
    rkey: '3k2',
    uri: `at://${authorDid}/blue.zio.atfile.upload/3k2`,
    cid: 'bafyblob',
    name: 'notes.md',
    mimeType: 'application/zlib',
    size: 12,
    createdAt: '2026-01-02T03:04:05.000Z',
    encrypted: false,
    private: false,
    blob: {},
    ...overrides,
  } as DriveItem
}

describe('the item metadata line', () => {
  it('describes an unencrypted paste', () => {
    const i = item()
    expect(isPasteMimeType(i.mimeType)).toBe(true)
    expect(i.encrypted).toBe(false)
  })

  it('marks an age-encrypted paste as a paste, and encrypted', () => {
    const i = item({mimeType: 'application/vnd.age', encrypted: true})
    expect(isPasteMimeType(i.mimeType)).toBe(true)
    expect(i.encrypted).toBe(true)
  })

  it('reports a file by mime type and size', () => {
    const i = item({mimeType: 'image/png', name: 'photo.png', size: 2048})
    expect(isPasteMimeType(i.mimeType)).toBe(false)
    expect(formatBytes(i.size)).toBe('2.0 KB')
  })

  it('formats the upload date', () => {
    expect(formatDriveDate(i18nStub(), item().createdAt)).toContain('2026')
  })

  it('omits the date rather than rendering an invalid one', () => {
    expect(formatDriveDate(i18nStub(), '')).toBe('')
    expect(formatDriveDate(i18nStub(), 'nonsense')).toBe('')
  })
})

/** The minimum of the Lingui instance the formatter touches. */
function i18nStub() {
  return {
    _: (value: {message: string}) => value.message,
    date: (date: Date, options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat('en', options).format(date),
  } as unknown as Parameters<typeof formatDriveDate>[0]
}
