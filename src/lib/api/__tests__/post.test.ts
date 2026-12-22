jest.unmock('multiformats/cid')
jest.unmock('multiformats/hashes/hasher')

import {type Client} from '@atproto/lex'
import {toDatetimeString} from '@atproto/syntax'
import {RichText} from '@bsky/sdk/richtext'
import {i18n} from '@lingui/core'
import {QueryClient} from '@tanstack/react-query'

import {fetchResolveLinkQuery} from '#/state/queries/resolve-link'
import {type PostDraft} from '#/view/com/composer/state/composer'
import {buildGameTile} from '#/features/games/tile'
import {deleteTile, publishTile} from '#/features/tiles/publish'
import {com} from '#/lexicons'
import {post} from '../index'

jest.mock('expo-contacts', () => ({}))
jest.mock('expo-linking', () => ({
  createURL: jest.fn(() => 'https://example.com'),
  parse: jest.fn(() => ({})),
  getInitialURL: jest.fn(() => Promise.resolve(null)),
  getLinkingURL: jest.fn(() => 'https://example.com'),
  useURL: jest.fn(() => null),
  addEventListener: jest.fn(() => ({remove: jest.fn()})),
  default: {
    createURL: jest.fn(() => 'https://example.com'),
    parse: jest.fn(() => ({})),
    getInitialURL: jest.fn(() => Promise.resolve(null)),
    addEventListener: jest.fn(() => ({remove: jest.fn()})),
  },
}))
jest.mock('expo-glass-effect', () => ({
  isLiquidGlassAvailable: () => false,
  isGlassEffectAPIAvailable: () => false,
  GlassView: () => null,
}))
jest.mock('#/Navigation', () =>
  new Proxy(
    {},
    {
      get: (_target, prop) =>
        prop === '__esModule' ? true : jest.fn(() => jest.fn()),
    },
  ),
)
jest.mock('#/logger', () => ({
  logger: {error: jest.fn()},
  Logger: {
    create: () => ({
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      metric: jest.fn(),
    }),
    Context: {Metric: 'Metric'},
  },
}))
jest.mock('#/features/tiles/policy', () => ({
  fetchTilesPaused: jest.fn(() => Promise.resolve(false)),
  TilesPausedError: class TilesPausedError extends Error {},
}))
jest.mock('#/features/tiles/availability', () => ({
  TILES_AVAILABLE: true,
  TilesUnavailableError: class TilesUnavailableError extends Error {},
}))
jest.mock('#/state/gallery', () => ({compressImage: jest.fn()}))
jest.mock('#/lib/api/upload-blob', () => ({
  uploadBlob: jest.fn(() =>
    Promise.resolve({
      blob: {
        $type: 'blob',
        ref: {$link: 'bafythumb'},
        mimeType: 'image/png',
        size: 3,
      },
    }),
  ),
}))
jest.mock('#/features/games/tile', () => ({buildGameTile: jest.fn()}))
jest.mock('#/features/tiles/publish', () => ({
  publishTile: jest.fn(),
  deleteTile: jest.fn(),
}))
jest.mock('#/state/queries/resolve-link', () => ({
  fetchResolveGifQuery: jest.fn(),
  fetchResolveLinkQuery: jest.fn(),
}))
jest.mock('#/state/queries/threadgate', () => ({
  createThreadgateRecord: jest.fn(),
  threadgateAllowUISettingToAllowRecordValue: jest.fn(),
}))

it('publishes ordinary posts in one validated batch, ignoring obsolete seasonal metadata', async () => {
  i18n.loadAndActivate({locale: 'en', messages: {}})
  const call = jest
    .fn<Promise<unknown>, [unknown, com.atproto.repo.applyWrites.$InputBody]>()
    .mockResolvedValue({})
  const client = {assertDid: 'did:plc:alice', call} as unknown as Client
  const createDraft = (id: string): PostDraft => ({
    id,
    richtext: new RichText({text: `Post ${id}`}),
    labels: [],
    tags: [],
    embed: {media: undefined, quote: undefined, link: undefined},
    shortenedGraphemeLength: 6,
  })
  const legacyDraft = {...createDraft('1'), halloweenCostumeNumber: 3}
  const {uris} = await post(new QueryClient(), {
    includeTopics: false,
    thread: {
      posts: [legacyDraft, createDraft('2')],
      threadgate: [{type: 'everybody'}],
      postgate: {
        $type: 'app.bsky.feed.postgate',
        createdAt: toDatetimeString(new Date()),
        post: 'at://did:plc:alice/app.bsky.feed.post/placeholder',
      },
    },
    appviewClient: client,
    pdsClient: client,
    chatClient: client,
  })

  expect(uris).toHaveLength(2)
  expect(call).toHaveBeenCalledTimes(1)
  expect(call).toHaveBeenCalledWith(com.atproto.repo.applyWrites, {
    repo: 'did:plc:alice',
    validate: true,
    writes: uris.map((uri, index) =>
      expect.objectContaining({
        $type: 'com.atproto.repo.applyWrites#create',
        collection: 'app.bsky.feed.post',
        rkey: uri.split('/').at(-1),
        value: expect.objectContaining({
          $type: 'app.bsky.feed.post',
          text: `Post ${index + 1}`,
        }),
      }),
    ),
  })
  for (const write of call.mock.calls[0][1].writes) {
    expect(write).not.toHaveProperty('value.isHalloweenCostume')
  }
})



/*
 * EUROSKY: a post that carries a tile. The card it is written with links to
 * the post itself by way of the tiles host and points at the tile; it is not
 * written at all while tiles are paused or for a tile whose author is not
 * verified.
 */
describe('a post with a game', () => {
  const TILE = {
    uri: 'at://did:plc:alice/ing.dasl.masl/3tile' as const,
    cid: 'bafytile',
  }

  function draft(): PostDraft {
    return {
      id: 'game',
      richtext: new RichText({text: 'Play this'}),
      labels: [],
      tags: [],
      embed: {
        media: {
          type: 'game',
          file: new Blob(['game']),
          thumb: new Blob(['thumb']),
          kind: 'tic80',
          title: 'Cart',
          alt: '',
        },
        quote: undefined,
        link: undefined,
      },
      shortenedGraphemeLength: 9,
    }
  }

  function client(reject?: Error) {
    const call = jest.fn(
      (
        method: unknown,
        _params: com.atproto.repo.applyWrites.$InputBody,
      ): Promise<unknown> => {
        if (method === com.atproto.repo.applyWrites) {
          return reject ? Promise.reject(reject) : Promise.resolve({})
        }
        return Promise.resolve({})
      },
    )
    return {client: {assertDid: 'did:plc:alice', call} as unknown as Client, call}
  }

  const publish = (pdsClient: Client) =>
    post(new QueryClient(), {
      includeTopics: false,
      thread: {
        posts: [draft()],
        threadgate: [{type: 'everybody'}],
        postgate: {
          $type: 'app.bsky.feed.postgate',
          createdAt: toDatetimeString(new Date()),
          post: 'at://did:plc:alice/app.bsky.feed.post/placeholder',
        },
      },
      appviewClient: pdsClient,
      pdsClient,
      chatClient: pdsClient,
    })

  beforeEach(() => {
    i18n.loadAndActivate({locale: 'en', messages: {}})
    jest.mocked(buildGameTile).mockReset()
    jest.mocked(publishTile).mockReset()
    jest.mocked(deleteTile).mockReset()
    jest.mocked(buildGameTile).mockResolvedValue({
      manifest: {name: 'Cart'},
      resources: {'/': {bytes: new Uint8Array()}},
    })
    jest.mocked(publishTile).mockResolvedValue({
      ref: TILE,
      manifest: {name: 'Cart', resources: {}},
    })
    jest.mocked(deleteTile).mockResolvedValue()
  })

  it('publishes the game as a tile and points the card at it', async () => {
    const {client: pdsClient, call} = client()
    await publish(pdsClient)

    expect(buildGameTile).toHaveBeenCalledWith(
      expect.objectContaining({kind: 'tic80', title: 'Cart'}),
    )
    expect(publishTile).toHaveBeenCalledTimes(1)
    // The only write here is the post; its value is the post record.
    const write = call.mock.calls[0][1].writes[0] as unknown as {
      value: {embed: {external: Record<string, unknown>}}
    }
    const external = write.value.embed.external
    expect(external.tile).toEqual(TILE)
    expect(external).not.toHaveProperty('witchsky$game')
    expect(external.uri).toMatch(/\/post\/[a-z0-9]+$/)
  })

  it('deletes the tile when the post write fails', async () => {
    const {client: pdsClient} = client(new Error('rejected'))
    await expect(publish(pdsClient)).rejects.toThrow('rejected')
    expect(deleteTile).toHaveBeenCalledWith(pdsClient, TILE)
  })

  it('keeps the tile after an ambiguous network failure', async () => {
    const {client: pdsClient} = client(new Error('Network request failed'))
    await expect(publish(pdsClient)).rejects.toThrow(/Internet connection/)
    expect(deleteTile).not.toHaveBeenCalled()
  })
})

/*
 * EUROSKY: the thread's topic goes on its first post as one more `tags`
 * entry; the post's text, hashtag included, is written as it is.
 */
describe('a post with a topic', () => {
  const write = async ({
    topic,
    replyTo,
  }: {
    topic: string | undefined
    replyTo?: string
  }) => {
    i18n.loadAndActivate({locale: 'en', messages: {}})
    const call = jest
      .fn<
        Promise<unknown>,
        [unknown, com.atproto.repo.applyWrites.$InputBody]
      >()
      .mockImplementation((method: unknown) => {
        if (method === com.atproto.repo.applyWrites) return Promise.resolve({})
        // resolveReply: the replied-to post
        return Promise.resolve({
          posts: [
            {
              uri: replyTo,
              cid: 'bafyreie5737gdxlw5i64vzichcalba3z2v5n6icifvx5xytvske7mr3hpm',
              record: {},
            },
          ],
        })
      })
    const client = {assertDid: 'did:plc:alice', call} as unknown as Client
    const createDraft = (id: string, text: string): PostDraft => {
      const richtext = new RichText({text})
      richtext.detectFacetsWithoutResolution()
      return {
        id,
        richtext,
        labels: [],
        tags: [],
        embed: {media: undefined, quote: undefined, link: undefined},
        shortenedGraphemeLength: text.length,
      }
    }
    await post(new QueryClient(), {
      includeTopics: false,
      thread: {
        posts: [
          createDraft('1', 'Dawn over the Spree #PhotoOfTheDay'),
          createDraft('2', 'And the bridge #PhotoOfTheDay'),
        ],
        threadgate: [{type: 'everybody'}],
        postgate: {
          $type: 'app.bsky.feed.postgate',
          createdAt: toDatetimeString(new Date()),
          post: 'at://did:plc:alice/app.bsky.feed.post/placeholder',
        },
      },
      replyTo,
      topic,
      appviewClient: client,
      pdsClient: client,
      chatClient: client,
    })
    const writes = call.mock.calls.find(
      ([method]) => method === com.atproto.repo.applyWrites,
    )![1].writes as {value: Record<string, unknown>}[]
    return writes.map(w => w.value)
  }

  it('writes the topic tag on the first post only', async () => {
    const [first, second] = await write({topic: '  Photo of the  Day '})
    expect(first.tags).toEqual(['social.eurosky.topic:Photo of the Day'])
    expect(first.text).toBe('Dawn over the Spree #PhotoOfTheDay')
    expect(second).not.toHaveProperty('tags')
  })

  it('writes no tag without a topic', async () => {
    const [first] = await write({topic: ''})
    expect(first).not.toHaveProperty('tags')
  })

  it('writes no tag on a reply: replies carry no topic', async () => {
    const [first] = await write({
      topic: 'Photo of the Day',
      replyTo: 'at://did:plc:bob/app.bsky.feed.post/3lroot',
    })
    expect(first).not.toHaveProperty('tags')
  })
})
