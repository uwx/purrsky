import {driveUriFromRoute, makeDriveLink, parseDriveLink} from './links'

describe('makeDriveLink', () => {
  it('uses the handle when there is a good one', () => {
    expect(makeDriveLink({did: 'did:plc:abc', handle: 'alice.test'}, '3k2')).toBe(
      '/alice.test/drive/3k2',
    )
  })

  it('falls back to the DID for an invalid handle', () => {
    expect(
      makeDriveLink({did: 'did:plc:abc', handle: 'handle.invalid'}, '3k2'),
    ).toBe('/did:plc:abc/drive/3k2')
  })

  it('falls back to the DID when there is no handle', () => {
    expect(makeDriveLink({did: 'did:plc:abc'}, '3k2')).toBe(
      '/did:plc:abc/drive/3k2',
    )
  })

  it('appends the language suffix and the passphrase fragment', () => {
    expect(
      makeDriveLink({did: 'did:plc:abc', handle: 'alice.test'}, '3k2', {
        language: 'md',
        passphrase: 'abc123',
      }),
    ).toBe('/alice.test/drive/3k2.md#abc123')
  })
})

describe('parseDriveLink', () => {
  it('round-trips every field through makeDriveLink', () => {
    const link = makeDriveLink(
      {did: 'did:plc:abc', handle: 'alice.test'},
      '3k2',
      {language: 'md', passphrase: 'abc123'},
    )
    expect(parseDriveLink(link)).toEqual({
      name: 'alice.test',
      rkey: '3k2',
      language: 'md',
      passphrase: 'abc123',
    })
  })

  it('accepts an absolute URL on any host', () => {
    expect(
      parseDriveLink('https://witchsky.app/alice.test/drive/3k2.md#pw'),
    ).toEqual({
      name: 'alice.test',
      rkey: '3k2',
      language: 'md',
      passphrase: 'pw',
    })
  })

  it('reads a DID author without treating the colons as a separator', () => {
    const parsed = parseDriveLink('/did:plc:abc/drive/3k2')
    expect(parsed?.name).toBe('did:plc:abc')
    expect(parsed?.rkey).toBe('3k2')
  })

  it('decodes a percent-encoded passphrase', () => {
    expect(
      parseDriveLink('/alice.test/drive/3k2#a%20b')?.passphrase,
    ).toBe('a b')
  })

  it('has no passphrase when there is no fragment', () => {
    expect(parseDriveLink('/alice.test/drive/3k2')?.passphrase).toBeUndefined()
  })

  it('rejects a URL that is not a Drive path', () => {
    expect(parseDriveLink('https://witchsky.app/alice.test/app/3k2')).toBe(
      undefined,
    )
    expect(parseDriveLink('https://witchsky.app/drive')).toBe(undefined)
    expect(parseDriveLink('https://witchsky.app/alice.test/drive/')).toBe(
      undefined,
    )
  })

  it('rejects a record key outside the allowed alphabet', () => {
    expect(parseDriveLink('/alice.test/drive/bad key')).toBe(undefined)
  })
})

describe('driveUriFromRoute', () => {
  it('builds the at-URI of the record in the given repo', () => {
    expect(driveUriFromRoute('did:plc:abc', '3k2')).toBe(
      'at://did:plc:abc/blue.zio.atfile.upload/3k2',
    )
  })
})
