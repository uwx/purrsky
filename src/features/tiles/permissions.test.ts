import {type Client} from '@atproto/lex'
import {QueryClient} from '@tanstack/react-query'

import {
  fetchIsTrustedTileAuthor,
  fetchTileAuthorVerdict,
  isVerifiedTileAuthor,
} from './permissions'

/*
 * The session state cannot be loaded by the test runner. The verification of
 * an author is stood in for by a table, and the profile by a counted call.
 */
const mockStatus = new Map<string, 'valid' | 'none'>()
const mockProfileCalls: string[] = []
let mockOffline = false
jest.mock('#/state/queries', () => ({STALE: {MINUTES: {FIVE: 300000}}}))
jest.mock('#/state/queries/profile', () => ({
  RQKEY: (did: string) => ['profile', did],
}))
jest.mock('#/state/session/util', () => ({
  readLastActiveAccount: () => undefined,
}))
jest.mock('#/state/queries/deer-verification', () => ({
  fetchDeerVerificationState: (
    _qc: unknown,
    profile: {did: string},
  ): Promise<unknown> =>
    Promise.resolve({
      verifiedStatus: mockStatus.get(profile.did) ?? 'none',
      trustedVerifierStatus: 'none',
    }),
}))
jest.mock('#/lexicons', () => ({
  app: {bsky: {actor: {getProfile: 'getProfile'}}},
}))

const DID = 'did:plc:rqbqpaaluty5v47jwciowpik'
const client = {
  call: (_method: unknown, params: {actor: string}) => {
    mockProfileCalls.push(params.actor)
    return mockOffline
      ? Promise.reject(new Error('offline'))
      : Promise.resolve({did: params.actor})
  },
} as unknown as Client

beforeEach(() => {
  mockStatus.clear()
  mockProfileCalls.length = 0
  mockOffline = false
})

describe('isVerifiedTileAuthor', () => {
  it('accepts an author with a valid verification', () => {
    expect(
      isVerifiedTileAuthor({
        verifiedStatus: 'valid',
        trustedVerifierStatus: 'none',
      }),
    ).toBe(true)
  })

  it('accepts a trusted verifier', () => {
    expect(
      isVerifiedTileAuthor({
        verifiedStatus: 'none',
        trustedVerifierStatus: 'valid',
      }),
    ).toBe(true)
  })

  it('refuses an unverified author', () => {
    expect(
      isVerifiedTileAuthor({
        verifiedStatus: 'none',
        trustedVerifierStatus: 'none',
      }),
    ).toBe(false)
  })

  it('refuses an author whose verification is invalid', () => {
    expect(
      isVerifiedTileAuthor({
        verifiedStatus: 'invalid',
        trustedVerifierStatus: 'invalid',
      }),
    ).toBe(false)
  })

  it('refuses when the verification is unknown', () => {
    expect(isVerifiedTileAuthor(undefined)).toBe(false)
  })
})

describe('fetchTileAuthorVerdict', () => {
  it('goes by the verification of the DID', async () => {
    mockStatus.set(DID, 'valid')
    const qc = new QueryClient()
    await expect(fetchTileAuthorVerdict(qc, client, DID)).resolves.toBe(true)
    await expect(
      fetchTileAuthorVerdict(qc, client, 'did:plc:someoneelse'),
    ).resolves.toBe(false)
  })

  it('takes a cached profile, unless asked afresh', async () => {
    const qc = new QueryClient()
    await fetchTileAuthorVerdict(qc, client, DID)
    await fetchTileAuthorVerdict(qc, client, DID)
    expect(mockProfileCalls).toEqual([DID])
    await fetchTileAuthorVerdict(qc, client, DID, {fresh: true})
    expect(mockProfileCalls).toEqual([DID, DID])
  })

  it('throws when the verification cannot be read, which the list check reads as no', async () => {
    mockStatus.set(DID, 'valid')
    mockOffline = true
    const qc = new QueryClient()
    await expect(fetchTileAuthorVerdict(qc, client, DID)).rejects.toThrow(
      'offline',
    )
    await expect(fetchIsTrustedTileAuthor(qc, client, DID)).resolves.toBe(
      false,
    )
  })
})
