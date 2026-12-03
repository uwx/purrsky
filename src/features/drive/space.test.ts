import {forgetDriveSpace, openDriveSpace, SpacesUnavailableError} from './space'

jest.mock('@atproto/lex-space', () => ({
  SpaceClient: {
    openSpace: jest.fn(() => 'opened-space'),
    createSpace: jest.fn(),
  },
  personalspace: {policy: {$build: jest.fn(() => ({}))}},
  lexicons: {
    com: {atproto: {space: {listSpaces: {main: 'list-spaces'}}}},
  },
}))

/*
 * The mocked client returns whatever the test's list-spaces call yields, so a
 * plain function is enough: `client.call` is the promise boundary.
 */
function client(listSpaces: () => unknown) {
  return {
    assertDid: 'did:plc:abc',
    agent: {},
    call: jest.fn(() => Promise.resolve(listSpaces())),
  } as never
}

const SPACE_REF = 'at:space/did:plc:abc/racing.puppykitty.drive/self'

beforeEach(() => {
  forgetDriveSpace()
})

describe('openDriveSpace', () => {
  it('opens the account space when the PDS lists it', async () => {
    const result = await openDriveSpace(
      client(() => ({spaces: [{space: SPACE_REF}]})),
    )
    expect(result).toBe('opened-space')
  })

  it('returns null when the account has no space yet', async () => {
    const result = await openDriveSpace(
      client(() => ({spaces: []})),
    )
    expect(result).toBeNull()
  })

  it('ignores a space of another type or another account', async () => {
    const result = await openDriveSpace(
      client(() => ({
        spaces: [
          {space: 'at:space/did:plc:abc/blue.zio.drive/self'},
          {space: 'at:space/did:plc:other/racing.puppykitty.drive/self'},
        ],
      })),
    )
    expect(result).toBeNull()
  })

  it('reports a PDS without Spaces as unavailable', async () => {
    await expect(
      openDriveSpace(
        client(() => {
          throw Object.assign(new Error('Unknown method'), {
            error: 'MethodNotImplemented',
          })
        }),
      ),
    ).rejects.toBeInstanceOf(SpacesUnavailableError)
  })

  it('reports a 501 as unavailable, the status an unimplemented XRPC returns', async () => {
    await expect(
      openDriveSpace(
        client(() => {
          throw Object.assign(new Error('Not implemented'), {status: 501})
        }),
      ),
    ).rejects.toBeInstanceOf(SpacesUnavailableError)
  })

  it('reports a 404 as unavailable', async () => {
    await expect(
      openDriveSpace(
        client(() => {
          throw Object.assign(new Error('Not found'), {status: 404})
        }),
      ),
    ).rejects.toBeInstanceOf(SpacesUnavailableError)
  })

  it('lets an auth error through, so the caller can ask for the grant', async () => {
    const error = Object.assign(new Error('Auth required'), {status: 401})
    await expect(
      openDriveSpace(
        client(() => {
          throw error
        }),
      ),
    ).rejects.toBe(error)
  })

  it('caches the opened space per account', async () => {
    const call = jest.fn(() => ({spaces: [{space: SPACE_REF}]}))
    const one = client(call)
    await openDriveSpace(one)
    await openDriveSpace(one)
    expect(call).toHaveBeenCalledTimes(1)
  })

  it('does not cache a failure, so a retry rechecks the PDS', async () => {
    const call = jest.fn(() => {
      throw Object.assign(new Error('Not implemented'), {status: 501})
    })
    const one = client(call)
    await expect(openDriveSpace(one)).rejects.toBeInstanceOf(
      SpacesUnavailableError,
    )
    await expect(openDriveSpace(one)).rejects.toBeInstanceOf(
      SpacesUnavailableError,
    )
    expect(call).toHaveBeenCalledTimes(2)
  })
})
