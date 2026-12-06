import {tileAuthorDid} from './author'

/*
 * The queries drag the session state in, which the test runner cannot load;
 * the parsing under test never calls them.
 */
jest.mock('#/state/queries', () => ({}))
jest.mock('#/state/queries/profile', () => ({}))
jest.mock('#/state/queries/deer-verification', () => ({}))
jest.mock('#/state/preferences/deer-verification', () => ({}))
jest.mock('./permissions', () => ({}))

const DID = 'did:plc:rqbqpaaluty5v47jwciowpik'

describe('tileAuthorDid', () => {
  it('is the DID of a canonical tile URI', () => {
    expect(tileAuthorDid(`at://${DID}/ing.dasl.masl/3mx6h2wjtgq2h`)).toBe(DID)
    expect(tileAuthorDid({uri: `at://${DID}/ing.dasl.masl/x`})).toBe(DID)
  })

  it('is undefined when the URI names the repo by handle', () => {
    expect(
      tileAuthorDid({uri: 'at://pyxorium.com/ing.dasl.masl/3mx6h2wjtgq2h'}),
    ).toBeUndefined()
  })

  it('is undefined for anything that is not a tile URI', () => {
    expect(tileAuthorDid(`at://${DID}/app.bsky.feed.post/3abc`)).toBeUndefined()
    expect(tileAuthorDid('https://example.com/')).toBeUndefined()
  })
})
