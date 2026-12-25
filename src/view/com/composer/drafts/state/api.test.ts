import {type LinkResolvers} from '#/lib/api/resolve'
import {getImageDim} from '#/lib/media/manip'
import {type ComposerImage} from '#/state/gallery'
import {
  composerReducer,
  createComposerState,
} from '#/view/com/composer/state/composer'
import {app} from '#/lexicons'
import {composerStateToDraft, draftToComposerPosts} from './api'

jest.mock('#/lib/api/resolve', () => ({resolveLink: jest.fn()}))
jest.mock('#/lib/deviceName', () => ({getDeviceName: () => 'Test device'}))
jest.mock('#/lib/media/manip', () => ({getImageDim: jest.fn()}))
jest.mock('#/lib/media/video/util', () => ({mimeToExt: jest.fn()}))
jest.mock('#/analytics/identifiers', () => ({getDeviceId: () => 'test-device'}))
jest.mock('#/state/gallery', () => ({createInitialImages: jest.fn()}))
jest.mock('#/state/queries/threadgate/util', () => ({
  threadgateAllowUISettingToAllowRecordValue: () => [],
}))
jest.mock('#/state/queries/threadgate', () => ({
  threadgateRecordToAllowUISetting: () => [],
}))
jest.mock('#/state/queries/postgate/util', () => ({
  createPostgateRecord: () => ({}),
}))
jest.mock('./logger', () => ({logger: {debug: jest.fn()}}))
jest.mock('./storage', () => ({}))
let mockTilesAvailable = false
jest.mock('#/features/tiles/availability', () => ({
  get TILES_AVAILABLE() {
    return mockTilesAvailable
  },
}))

it('restores legacy seasonal drafts as ordinary posts without losing their text', async () => {
  let state = createComposerState({
    initText: 'Trick or treat',
    initExternalUri: undefined,
    initMention: undefined,
    initImageUris: undefined,
    initQuoteUri: undefined,
    initInteractionSettings: undefined,
  })
  state = composerReducer(state, {type: 'add_post'})
  const {draft} = await composerStateToDraft({} as LinkResolvers, state)
  const legacy = {
    ...draft,
    posts: draft.posts.map((post, index) =>
      index === 0 ? {...post, halloweenCostumeNumber: 3} : post,
    ),
  }
  const parsed = app.bsky.draft.defs.draft.parse(legacy)
  const {posts} = await draftToComposerPosts(parsed, new Map())
  expect(posts).toHaveLength(2)
  expect(posts[0].richtext.text).toBe('Trick or treat')
  expect(posts[0]).not.toHaveProperty('halloweenCostumeNumber')
  expect(posts[1]).not.toHaveProperty('halloweenCostumeNumber')
})

describe('restoring a draft with a tile', () => {
  const TILE = 'at://did:plc:author/ing.dasl.masl/minesweeper'

  function draftWithLink(uri: string) {
    return app.bsky.draft.defs.draft.parse({
      $type: 'app.bsky.draft.defs#draft',
      posts: [
        {
          $type: 'app.bsky.draft.defs#draftPost',
          text: 'Play this',
          embedExternals: [
            {$type: 'app.bsky.draft.defs#draftEmbedExternal', uri},
          ],
        },
      ],
    })
  }

  afterEach(() => {
    mockTilesAvailable = false
  })

  it('leaves the tile out where tiles are off, and keeps the text', async () => {
    const {posts} = await draftToComposerPosts(draftWithLink(TILE), new Map())
    expect(posts[0].richtext.text).toBe('Play this')
    expect(posts[0].embed.link).toBeUndefined()
  })

  it('keeps the tile where tiles are on, as on the web', async () => {
    mockTilesAvailable = true
    const {posts} = await draftToComposerPosts(draftWithLink(TILE), new Map())
    expect(posts[0].embed.link).toEqual({type: 'link', uri: TILE})
  })

  it('still restores an ordinary link where tiles are off', async () => {
    const {posts} = await draftToComposerPosts(
      draftWithLink('https://example.com/'),
      new Map(),
    )
    expect(posts[0].embed.link).toEqual({
      type: 'link',
      uri: 'https://example.com/',
    })
  })
})

describe('restoring split carousel drafts', () => {
  function image(id: string, carousel = false): ComposerImage {
    return {
      alt: '',
      ...(carousel ? {carousel: true as const} : {}),
      source: {
        id,
        path: `file:///test/${id}.jpg`,
        width: 100,
        height: 100,
        mime: 'image/jpeg',
      },
    }
  }

  async function roundTrip(images: ComposerImage[]) {
    let state = createComposerState({
      initText: undefined,
      initMention: undefined,
      initImageUris: undefined,
      initQuoteUri: undefined,
      initInteractionSettings: undefined,
    })
    state = composerReducer(state, {
      type: 'update_post',
      postId: state.thread.posts[0].id,
      postAction: {type: 'embed_add_images', images},
    })
    const {draft, localRefPaths} = await composerStateToDraft(
      {} as LinkResolvers,
      state,
    )
    const parsed = app.bsky.draft.defs.draft.parse(draft)
    const {posts} = await draftToComposerPosts(parsed, localRefPaths)
    return posts[0].embed.media
  }

  beforeEach(() => {
    ;(getImageDim as jest.Mock).mockResolvedValue({width: 100, height: 100})
  })

  it('restores a marked two-piece split as a gallery', async () => {
    const media = await roundTrip([
      image('piece-1', true),
      image('piece-2', true),
    ])

    expect(media?.type).toBe('gallery')
    if (media?.type !== 'gallery') throw new Error('Missing gallery media')
    expect(media.images).toHaveLength(2)
    expect(media.images.every(img => img.carousel === true)).toBe(true)
  })

  it('restores two unmarked images as images', async () => {
    const media = await roundTrip([image('ordinary-1'), image('ordinary-2')])

    expect(media?.type).toBe('images')
    if (media?.type !== 'images') throw new Error('Missing images media')
    expect(media.images).toHaveLength(2)
    expect(media.images.every(img => !img.carousel)).toBe(true)
  })
})
