import {beforeEach, describe, expect, it, jest} from '@jest/globals'

jest.mock('#/analytics/identifiers', () => ({
  getDeviceId: jest.fn(),
  getSessionId: jest.fn(),
}))

import {getDeviceId, getSessionId} from '#/analytics/identifiers'
import {app} from '#/lexicons'
import {createLexClient} from './lexClient'

const fetchHandler = jest.fn(
  (_path: `/${string}`, _init: RequestInit): Promise<Response> =>
    Promise.resolve(
      new Response(
        JSON.stringify({did: 'did:plc:alice', handle: 'alice.test'}),
        {headers: {'content-type': 'application/json'}},
      ),
    ),
)

function requestHeaders(call: number): Headers {
  return new Headers(fetchHandler.mock.calls[call][1].headers)
}

describe('createLexClient URLSearchParams size', () => {
  /*
   * React Native's URLSearchParams has no `size`, and lex-rpc silently drops
   * the query string when it is missing (`if (!queryString.size) return path`).
   * Without the patch every parameterized XRPC call went out bare and the
   * server answered `Missing required key`.
   */
  it('gives a URLSearchParams without size an entry count', () => {
    const Original = globalThis.URLSearchParams
    class NoSize {
      private entries: [string, string][] = []
      append(k: string, v: string) {
        this.entries.push([k, v])
      }
      forEach(cb: (v: string, k: string) => void) {
        for (const [k, v] of this.entries) cb(v, k)
      }
      toString() {
        return this.entries.map(([k, v]) => `${k}=${v}`).join('&')
      }
    }
    try {
      // @ts-expect-error deliberately installing a polyfill without `size`
      globalThis.URLSearchParams = NoSize
      // Precondition: the class in play really lacks `size`, which is what
      // made lex drop the query string.
      expect('size' in NoSize.prototype).toBe(false)

      createLexClient({} as never)

      const params = new NoSize() as unknown as {
        append: (k: string, v: string) => void
        size: number
      }
      params.append('list', 'at://x')
      params.append('limit', '1')
      expect(params.size).toBe(2)
    } finally {
      globalThis.URLSearchParams = Original
    }
  })
})

describe('createLexClient', () => {
  beforeEach(() => {
    fetchHandler.mockClear()
  })

  it('sends the current device and session identifiers on every request', async () => {
    jest.mocked(getDeviceId).mockReturnValue('device-123')
    jest.mocked(getSessionId).mockReturnValue('session-123')
    const client = createLexClient(
      {fetchHandler},
      {includeDeviceSessionHeaders: true},
    )

    await client.call(app.bsky.actor.getProfile, {actor: 'alice.test'})
    jest.mocked(getSessionId).mockReturnValue('session-456')
    await client.call(app.bsky.actor.getProfile, {actor: 'alice.test'})

    expect(requestHeaders(0).get('x-atproto-device-id')).toBe('device-123')
    expect(requestHeaders(0).get('x-atproto-session-id')).toBe('session-123')
    expect(requestHeaders(1).get('x-atproto-device-id')).toBe('device-123')
    expect(requestHeaders(1).get('x-atproto-session-id')).toBe('session-456')
  })

  it('omits identifiers unless the destination explicitly opts in', async () => {
    jest.mocked(getDeviceId).mockReturnValue('device-123')
    jest.mocked(getSessionId).mockReturnValue('session-123')
    const client = createLexClient({fetchHandler})

    await client.call(app.bsky.actor.getProfile, {actor: 'alice.test'})

    expect(requestHeaders(0).get('x-atproto-device-id')).toBeNull()
    expect(requestHeaders(0).get('x-atproto-session-id')).toBeNull()
  })

  it('omits the device identifier before initialization', async () => {
    jest.mocked(getDeviceId).mockReturnValue(undefined)
    jest.mocked(getSessionId).mockReturnValue('session-123')
    const client = createLexClient(
      {fetchHandler},
      {includeDeviceSessionHeaders: true},
    )

    await client.call(app.bsky.actor.getProfile, {actor: 'alice.test'})

    expect(requestHeaders(0).get('x-atproto-device-id')).toBeNull()
    expect(requestHeaders(0).get('x-atproto-session-id')).toBe('session-123')
  })
})
