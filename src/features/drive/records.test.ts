import {AGE_MIME_TYPE, ATPASTE_FINGER_ID, DRIVE_FINGER_ID} from './constants'
import {buildUploadRecord, parseUploadRecord} from './records'

const URI = 'at://did:plc:abc/blue.zio.atfile.upload/3k2'

/** A blob ref as the service returns it. */
const blob = {
  $type: 'blob' as const,
  ref: {$link: 'bafkreigh2akiscaildcjqxzblahblahblahblahblahblah'} as never,
  mimeType: 'text/markdown',
  size: 12,
}

function record(fingerId: string | undefined, overrides: object = {}) {
  return {
    $type: 'blue.zio.atfile.upload',
    blob,
    file: {name: 'notes.md', mimeType: 'text/markdown', size: 12},
    createdAt: '2026-01-02T03:04:05.000Z',
    finger: fingerId
      ? {$type: 'blue.zio.atfile.finger#browser', id: fingerId}
      : undefined,
    ...overrides,
  }
}

describe('parseUploadRecord', () => {
  it('reads a record this app wrote', () => {
    const item = parseUploadRecord(URI, record(DRIVE_FINGER_ID), {
      private: false,
    })
    expect(item).toMatchObject({
      rkey: '3k2',
      uri: URI,
      name: 'notes.md',
      mimeType: 'text/markdown',
      size: 12,
      createdAt: '2026-01-02T03:04:05.000Z',
      encrypted: false,
      private: false,
    })
  })

  it('reads an atpaste paste, so another client does not hide it', () => {
    const item = parseUploadRecord(URI, record(ATPASTE_FINGER_ID), {
      private: true,
    })
    expect(item?.private).toBe(true)
  })

  it('skips a record written by another client', () => {
    expect(
      parseUploadRecord(URI, record('some.other.client'), {private: false}),
    ).toBeUndefined()
  })

  it('skips a record with no finger at all', () => {
    expect(
      parseUploadRecord(URI, record(undefined), {private: false}),
    ).toBeUndefined()
  })

  it('skips a record that points at no blob', () => {
    expect(
      parseUploadRecord(
        URI,
        record(DRIVE_FINGER_ID, {blob: undefined}),
        {private: false},
      ),
    ).toBeUndefined()
  })

  it('skips a value that is not an object', () => {
    expect(parseUploadRecord(URI, null, {private: false})).toBeUndefined()
    expect(parseUploadRecord(URI, '#not-a-record', {private: false})).toBeUndefined()
  })

  it('marks an age blob as encrypted', () => {
    const value = record(DRIVE_FINGER_ID, {
      file: {name: 'secret.md', mimeType: AGE_MIME_TYPE, size: 40},
    })
    expect(parseUploadRecord(URI, value, {private: true})?.encrypted).toBe(true)
  })

  it('falls back to the record key and zero size when the file is absent', () => {
    const value = record(DRIVE_FINGER_ID, {file: undefined})
    const item = parseUploadRecord(URI, value, {private: false})
    expect(item?.name).toBe('3k2')
    expect(item?.size).toBe(0)
    expect(item?.mimeType).toBe('application/octet-stream')
  })
})

describe('buildUploadRecord', () => {
  it('carries the finger this app filters on', () => {
    const built = buildUploadRecord({
      blob,
      name: 'notes.md',
      mimeType: 'text/markdown',
      size: 12,
    })
    expect(built.finger).toMatchObject({
      $type: 'blue.zio.atfile.finger#browser',
      id: DRIVE_FINGER_ID,
    })
    expect(built.file?.name).toBe('notes.md')
  })

  it('writes a sha-256 checksum of the stored bytes, which atpaste can verify', () => {
    const storedBytes = new TextEncoder().encode('hello')
    const built = buildUploadRecord({
      blob,
      name: 'notes.md',
      mimeType: 'text/markdown',
      size: 5,
      storedBytes,
    })
    expect(built.checksum).toEqual({
      algo: 'sha-256',
      hash: '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
    })
  })

  it('omits the checksum when the bytes were not kept', () => {
    const built = buildUploadRecord({
      blob,
      name: 'x',
      mimeType: 'text/plain',
      size: 1,
    })
    expect(built.checksum).toBeUndefined()
  })

  it('reads back through parseUploadRecord', () => {
    const built = buildUploadRecord({
      blob,
      name: 'notes.md',
      mimeType: 'text/markdown',
      size: 12,
    })
    expect(parseUploadRecord(URI, built, {private: false})?.name).toBe(
      'notes.md',
    )
  })
})
