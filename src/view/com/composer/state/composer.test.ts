import {RichText} from '@bsky/sdk/richtext'
import {MAX_GRAPHEME_LENGTH} from '#/lib/constants'
import {type ComposerImage} from '#/state/gallery'
import {
  composerReducer,
  createComposerState,
  type ComposerState,
  MAX_GALLERY_IMAGES,
  type PostAction,
} from './composer'

jest.mock('#/state/gallery', () => ({
  createInitialImages: jest.fn(),
}))
jest.mock('#/logger', () => ({
  logger: {
    warn: jest.fn(),
  },
}))
jest.mock('#/state/queries/postgate/util', () => ({
  createPostgateRecord: jest.fn(() => ({})),
}))
jest.mock('#/state/queries/threadgate', () => ({
  threadgateRecordToAllowUISetting: jest.fn(() => []),
}))

function createState() {
  return createComposerState({
    initText: undefined,
    initMention: undefined,
    initImageUris: undefined,
    initQuoteUri: undefined,
    initInteractionSettings: undefined,
  })
}

describe('composerReducer', () => {
  describe('retarget', () => {
    it.each(['reply', 'quote'])(
      'switches to a %s while preserving thread contents and media',
      kind => {
        const initial = createComposerState({
          initText: 'keep my words',
          initMention: undefined,
          initImageUris: undefined,
          initQuoteUri: 'at://did:plc:alice/app.bsky.feed.post/original',
          initInteractionSettings: undefined,
        })
        initial.thread.posts[0].embed.media = {type: 'images', images: []}
        initial.draftId = 'saved-draft'
        initial.loadedMediaMap = new Map([['photo', 'cached-photo']])
        const state = composerReducer(initial, {type: 'add_post'})
        const first = state.thread.posts[0]
        const next = composerReducer(state, {
          type: 'retarget',
          quoteUri:
            kind === 'quote'
              ? 'at://did:plc:bob/app.bsky.feed.post/target'
              : undefined,
        })

        expect(next.thread.posts[0].richtext).toBe(first.richtext)
        expect(next.thread.posts[0].embed.media).toBe(first.embed.media)
        expect(next.thread.posts[0].embed.link).toBe(first.embed.link)
        if (kind === 'quote') {
          expect(next.thread.posts[0].embed.quote?.uri).toContain(
            '/post/target',
          )
        } else {
          expect(next.thread.posts[0].embed.quote).toBeUndefined()
        }
        expect(next.thread.posts[1]).toBe(state.thread.posts[1])
        expect(next.draftId).toBe('saved-draft')
        expect(next.loadedMediaMap).toBe(state.loadedMediaMap)
        expect(next.activePostIndex).toBe(0)
        expect(next.isDirty).toBe(true)
        expect(next.mutableNeedsFocusActive).toBe(true)
      },
    )
  })
  it('preselects the requested topic for the first post only', () => {
    const topic = {value: 'Config2026'}
    const state = createComposerState({
      initText: undefined,
      initTopic: topic,
      initMention: undefined,
      initImageUris: undefined,
      initQuoteUri: undefined,
      initInteractionSettings: undefined,
    })

    const next = composerReducer(state, {type: 'add_post'})
    expect(next.thread.posts.map(post => post.topic)).toEqual([
      topic,
      undefined,
    ])
  })

  it('keeps a topic on the post it was selected for and lets it be cleared', () => {
    let state = composerReducer(createState(), {type: 'add_post'})
    const first = state.thread.posts[0]
    const topic = {value: 'Config2026'}
    state = composerReducer(state, {
      type: 'update_post',
      postId: first.id,
      postAction: {type: 'update_topic', topic},
    })

    expect(state.thread.posts[0].topic).toEqual(topic)
    expect(state.thread.posts[0].richtext).toBe(first.richtext)
    expect(state.thread.posts[1].topic).toBeUndefined()

    state = composerReducer(state, {
      type: 'update_post',
      postId: first.id,
      postAction: {type: 'update_topic', topic: undefined},
    })

    expect(state.thread.posts[0].topic).toBeUndefined()
  })

  describe('add_post', () => {
    it('selects the appended post and requests focus', () => {
      const state = createState()

      const nextState = composerReducer(state, {type: 'add_post'})

      expect(nextState.thread.posts).toHaveLength(2)
      expect(nextState.activePostIndex).toBe(1)
      expect(nextState.mutableNeedsFocusActive).toBe(true)
    })

    it('selects a post inserted in the middle of a thread', () => {
      let state = createState()
      state = composerReducer(state, {type: 'add_post'})
      state = composerReducer(state, {type: 'add_post'})

      const lastPostId = state.thread.posts[2].id
      state = composerReducer(state, {
        type: 'focus_post',
        postId: state.thread.posts[0].id,
      })

      const nextState = composerReducer(state, {type: 'add_post'})

      expect(nextState.thread.posts).toHaveLength(4)
      expect(nextState.activePostIndex).toBe(1)
      expect(nextState.thread.posts[2].id).not.toBe(lastPostId)
      expect(nextState.thread.posts[3].id).toBe(lastPostId)
      expect(nextState.mutableNeedsFocusActive).toBe(true)
    })
  })
})

it('focuses adjacent posts without moving or dirtying the thread', () => {
  let state = composerReducer(createState(), {type: 'add_post'})
  state = {...state, isDirty: false}
  const focused = composerReducer(state, {
    type: 'focus_adjacent_post',
    direction: 'up',
  })
  expect(focused.activePostIndex).toBe(0)
  expect(focused.thread).toBe(state.thread)
  expect(focused.isDirty).toBe(false)
  expect(focused.mutableNeedsFocusActive).toBe(true)
  expect(
    composerReducer(focused, {type: 'focus_adjacent_post', direction: 'up'}),
  ).toBe(focused)
})

it('restores video ownership, alt text and caption tracks when redrafting', () => {
  const captions = [
    {lang: 'en', file: {name: 'en.vtt'} as File},
    {lang: 'fr', file: {name: 'fr.vtt'} as File},
  ]
  const state = createComposerState({
    initText: 'Redrafted post',
    initMention: undefined,
    initImageUris: undefined,
    initQuoteUri: undefined,
    initInteractionSettings: undefined,
    initVideoUri: {
      uri: 'https://video.test/playlist.m3u8',
      width: 1920,
      height: 1080,
      blobRef: {cid: 'original', mimeType: 'video/mp4'} as never,
      ownerDid: 'did:plc:source',
      altText: 'Video description',
      captions,
      originalCaptions: [
        {lang: 'de', file: {cid: 'caption', mimeType: 'text/vtt'}},
      ],
    },
  })
  const media = state.thread.posts[0].embed.media
  expect(media?.type).toBe('video')
  if (media?.type !== 'video') throw new Error('Missing video')
  expect(media.video.status).toBe('done')
  expect(media.video.captions).toEqual(captions)
  expect(media.video.altText).toBe('Video description')
  if (media.video.status !== 'done') throw new Error('Video not ready')
  expect(media.video.pendingPublish.ownerDid).toBe('did:plc:source')
  expect(
    'originalCaptions' in media.video && media.video.originalCaptions?.[0].lang,
  ).toBe('de')
})

describe('createComposerState', () => {
  const quoteUri = 'at://did:plc:alice/app.bsky.feed.post/3kquote'

  it('quotes the post at initQuoteUri', () => {
    const state = createComposerState({
      initText: undefined,
      initMention: undefined,
      initImageUris: undefined,
      initQuoteUri: quoteUri,
      initInteractionSettings: undefined,
    })

    expect(state.thread.posts[0].embed.quote).toEqual({
      type: 'link',
      uri: 'https://witchsky.app/profile/did:plc:alice/post/3kquote',
    })
  })

  it('prefers initQuoteUri over a post link in initText', () => {
    const state = createComposerState({
      initText: 'look https://bsky.app/profile/bob.test/post/3kother',
      initMention: undefined,
      initImageUris: undefined,
      initQuoteUri: quoteUri,
      initInteractionSettings: undefined,
    })

    expect(state.thread.posts[0].embed.quote?.uri).toBe(
      'https://witchsky.app/profile/did:plc:alice/post/3kquote',
    )
  })
})

describe('the topic of a thread (EUROSKY)', () => {
  function writeFirstPost(
    state: ReturnType<typeof createState>,
    text: string,
    index = 0,
  ) {
    const richtext = new RichText({text})
    richtext.detectFacetsWithoutResolution()
    return composerReducer(state, {
      type: 'update_post',
      postId: state.thread.posts[index].id,
      postAction: {type: 'update_richtext', richtext},
    })
  }

  it('starts empty, ready to take the first hashtag', () => {
    expect(createState().topic).toEqual({value: '', followsHashtag: true})
  })

  it('takes the first hashtag of the first post, which stays in the text', () => {
    const state = writeFirstPost(createState(), 'Dawn #PhotoOfTheDay #Spree')
    expect(state.topic).toEqual({
      value: 'PhotoOfTheDay',
      followsHashtag: true,
    })
    expect(state.thread.posts[0].richtext.text).toBe(
      'Dawn #PhotoOfTheDay #Spree',
    )
  })

  it("ignores the hashtags of the thread's other posts", () => {
    let state = writeFirstPost(createState(), 'Dawn')
    state = composerReducer(state, {type: 'add_post'})
    state = writeFirstPost(state, 'More #Berlin', 1)
    expect(state.topic?.value).toBe('')
  })

  it('keeps a topic the writer typed', () => {
    let state = composerReducer(createState(), {
      type: 'set_topic',
      value: 'Formula 1',
    })
    state = writeFirstPost(state, 'Lap 12 #Monza')
    expect(state.topic).toEqual({value: 'Formula 1', followsHashtag: false})
    expect(state.isDirty).toBe(true)
  })

  it('stays empty after the writer cleared it by hand', () => {
    let state = writeFirstPost(createState(), 'Dawn #PhotoOfTheDay')
    state = composerReducer(state, {type: 'set_topic', value: ''})
    state = writeFirstPost(state, 'Dawn #PhotoOfTheDay #Berlin')
    expect(state.topic).toEqual({value: '', followsHashtag: false})
  })

  it('takes the spelling the topics service knows for the hashtag', () => {
    let state = writeFirstPost(createState(), 'Dawn #PhotoOfTheDay')
    state = composerReducer(state, {
      type: 'apply_known_topic',
      displayName: 'Photo of the Day',
    })
    expect(state.topic?.value).toBe('Photo of the Day')
    // An answer for another topic changes nothing.
    expect(
      composerReducer(state, {type: 'apply_known_topic', displayName: 'Photo'}),
    ).toBe(state)
  })

  it("starts with the topic of the feed it was started from, as the writer's", () => {
    let state = composerReducer(createState(), {
      type: 'apply_feed_topic',
      displayName: 'Formula 1',
    })
    expect(state.topic).toEqual({value: 'Formula 1', followsHashtag: false})
    // Nothing the writer did: closing asks nothing.
    expect(state.isDirty).toBe(false)
    // Hashtags typed afterwards don't change it.
    state = writeFirstPost(state, 'Lap 12 #Monza')
    expect(state.topic?.value).toBe('Formula 1')
    // An answer arriving after the first hashtag filled the topic still wins.
    let hashtagFirst = writeFirstPost(createState(), 'Lap 12 #Monza')
    hashtagFirst = composerReducer(hashtagFirst, {
      type: 'apply_feed_topic',
      displayName: 'Formula 1',
    })
    expect(hashtagFirst.topic?.value).toBe('Formula 1')
  })

  it("starts with the topic of the topic page it was started from, as the writer's", () => {
    const fromTopicPage = (initText?: string) =>
      createComposerState({
        initText,
        initMention: undefined,
        initImageUris: undefined,
        initQuoteUri: undefined,
        initInteractionSettings: undefined,
        initExternalUri: undefined,
        initEuroskyTopic: ' #Formula  1 ',
      })
    let state = fromTopicPage()
    expect(state.topic).toEqual({value: 'Formula 1', followsHashtag: false})
    expect(state.isDirty).toBe(false)
    // Hashtags, typed or shared, don't change it.
    state = writeFirstPost(state, 'Lap 12 #Monza')
    expect(state.topic?.value).toBe('Formula 1')
    expect(fromTopicPage('Read this #Monza').topic?.value).toBe('Formula 1')
    // The writer can still change or clear it.
    state = composerReducer(state, {type: 'set_topic', value: ''})
    expect(state.topic).toEqual({value: '', followsHashtag: false})
  })

  it("keeps a topic the writer chose before the feed's topic was named", () => {
    const state = composerReducer(createState(), {
      type: 'set_topic',
      value: 'Night Trains',
    })
    expect(
      composerReducer(state, {
        type: 'apply_feed_topic',
        displayName: 'Formula 1',
      }),
    ).toBe(state)
  })

  it('follows the new first post when the first one is removed', () => {
    let state = writeFirstPost(createState(), 'Dawn #PhotoOfTheDay')
    state = composerReducer(state, {type: 'add_post'})
    state = writeFirstPost(state, 'Later #Berlin', 1)
    state = composerReducer(state, {
      type: 'remove_post',
      postId: state.thread.posts[0].id,
    })
    expect(state.topic?.value).toBe('Berlin')
  })

  it('takes the first hashtag of shared text', () => {
    const state = createComposerState({
      initText: 'Read this #ClimateWeek',
      initMention: undefined,
      initImageUris: undefined,
      initQuoteUri: undefined,
      initInteractionSettings: undefined,
      initExternalUri: undefined,
    })
    expect(state.topic?.value).toBe('ClimateWeek')
  })

  it('takes the first hashtag again for a restored draft', () => {
    const richtext = new RichText({text: 'Dawn #PhotoOfTheDay'})
    richtext.detectFacetsWithoutResolution()
    const state = composerReducer(
      composerReducer(createState(), {type: 'set_topic', value: 'Typed'}),
      {
        type: 'restore_from_draft',
        draftId: 'draft-1',
        posts: [
          {
            id: 'p1',
            richtext,
            labels: [],
            tags: [],
            embed: {quote: undefined, media: undefined, link: undefined},
            shortenedGraphemeLength: richtext.graphemeLength,
          },
        ],
        threadgateAllow: undefined,
        postgateEmbeddingRules: undefined,
        loadedMedia: new Map(),
        originalLocalRefs: new Set(),
      },
    )
    expect(state.topic).toEqual({
      value: 'PhotoOfTheDay',
      followsHashtag: true,
    })
  })
})

describe('composerReducer polls', () => {
  function updatePost(
    state: ReturnType<typeof createState>,
    postAction: PostAction,
  ) {
    return composerReducer(state, {
      type: 'update_post',
      postId: state.thread.posts[0].id,
      postAction,
    })
  }

  it('adds a link card alongside a poll', () => {
    let state = updatePost(createState(), {type: 'poll_add'})
    state = updatePost(state, {
      type: 'embed_add_uri',
      uri: 'https://example.com',
    })

    expect(state.thread.posts[0].poll).toBeDefined()
    expect(state.thread.posts[0].embed.link?.uri).toBe('https://example.com')
  })

  it('adds a poll to a post with a link card', () => {
    let state = updatePost(createState(), {
      type: 'embed_add_uri',
      uri: 'https://example.com',
    })
    state = updatePost(state, {type: 'poll_add'})

    expect(state.thread.posts[0].poll).toBeDefined()
    expect(state.thread.posts[0].embed.link).toBeDefined()
  })

  it('ignores a quote added while a poll is attached', () => {
    let state = updatePost(createState(), {type: 'poll_add'})
    state = updatePost(state, {
      type: 'embed_add_uri',
      uri: 'https://bsky.app/profile/bob.test/post/3kquote',
    })

    expect(state.thread.posts[0].poll).toBeDefined()
    expect(state.thread.posts[0].embed.quote).toBeUndefined()
  })

  it.each([
    'https://bsky.app/profile/bob.test/feed/hot',
    'https://bsky.app/profile/bob.test/lists/3klist',
    'https://bsky.app/starter-pack/bob.test/3kpack',
    'https://bsky.app/start/bob.test/3kpack',
    'https://go.bsky.app/AbCdEf',
  ] as const)(
    'ignores a record link added while a poll is attached: %s',
    uri => {
      let state = updatePost(createState(), {type: 'poll_add'})
      state = updatePost(state, {type: 'embed_add_uri', uri})

      expect(state.thread.posts[0].poll).toBeDefined()
      expect(state.thread.posts[0].embed.link).toBeUndefined()
    },
  )

  it('does not add a poll to a post with a feed card', () => {
    let state = updatePost(createState(), {
      type: 'embed_add_uri',
      uri: 'https://bsky.app/profile/bob.test/feed/hot',
    })
    state = updatePost(state, {type: 'poll_add'})

    expect(state.thread.posts[0].poll).toBeUndefined()
  })

  it('does not add a poll to a post with a quote', () => {
    let state = updatePost(createState(), {
      type: 'embed_add_uri',
      uri: 'https://bsky.app/profile/bob.test/post/3kquote',
    })
    state = updatePost(state, {type: 'poll_add'})

    expect(state.thread.posts[0].poll).toBeUndefined()
  })

  it('starts with the default theme and keeps a chosen one', () => {
    let state = updatePost(createState(), {type: 'poll_add'})
    expect(state.thread.posts[0].poll?.theme).toBe('default')

    state = updatePost(state, {type: 'poll_set_theme', theme: 'green'})
    state = updatePost(state, {type: 'poll_add_option'})

    expect(state.thread.posts[0].poll?.theme).toBe('green')
  })
})

describe('composerReducer split image carousel', () => {
  function updateFirstPost(state: ComposerState, postAction: PostAction) {
    return composerReducer(state, {
      type: 'update_post',
      postId: state.thread.posts[0].id,
      postAction,
    })
  }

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

  it('replaces a wide image in place with marked pieces and uses the gallery variant', () => {
    const source = image('source')
    let state = updateFirstPost(createState(), {
      type: 'embed_add_images',
      images: [image('left'), source, image('right')],
    })
    const pieces = [image('piece-1', true), image('piece-2', true)]
    state = updateFirstPost(state, {
      type: 'embed_split_image',
      image: source,
      pieces,
    })

    const media = state.thread.posts[0].embed.media
    expect(media?.type).toBe('gallery')
    if (media?.type !== 'gallery') throw new Error('Missing gallery media')
    expect(media.images.map(img => img.source.id)).toEqual([
      'left',
      'piece-1',
      'piece-2',
      'right',
    ])
  })

  it('demotes to images when removing one marked piece leaves a single image', () => {
    const first = image('piece-1', true)
    const second = image('piece-2', true)
    let state = updateFirstPost(createState(), {
      type: 'embed_add_images',
      images: [first, second],
    })
    expect(state.thread.posts[0].embed.media?.type).toBe('gallery')

    state = updateFirstPost(state, {type: 'embed_remove_image', image: second})
    const media = state.thread.posts[0].embed.media
    expect(media?.type).toBe('images')
    if (media?.type !== 'images') throw new Error('Missing images media')
    expect(media.images.map(img => img.source.id)).toEqual(['piece-1'])
  })

  it('stays a gallery while a marked piece remains and demotes when all are removed', () => {
    const first = image('piece-1', true)
    const second = image('piece-2', true)
    let state = updateFirstPost(createState(), {
      type: 'embed_add_images',
      images: [first, second],
    })
    state = updateFirstPost(state, {
      type: 'embed_add_images',
      images: [image('ordinary-1'), image('ordinary-2')],
    })
    expect(state.thread.posts[0].embed.media?.type).toBe('gallery')

    state = updateFirstPost(state, {type: 'embed_remove_image', image: first})
    expect(state.thread.posts[0].embed.media?.type).toBe('gallery')

    state = updateFirstPost(state, {type: 'embed_remove_image', image: second})
    const media = state.thread.posts[0].embed.media
    expect(media?.type).toBe('images')
    if (media?.type !== 'images') throw new Error('Missing images media')
    expect(media.images.map(img => img.source.id)).toEqual([
      'ordinary-1',
      'ordinary-2',
    ])
  })

  it('rejects a split that would exceed the gallery cap', () => {
    const source = image('source')
    let state = updateFirstPost(createState(), {
      type: 'embed_add_images',
      images: [
        source,
        ...Array.from({length: MAX_GALLERY_IMAGES - 1}, (_, i) =>
          image(`extra-${i}`),
        ),
      ],
    })
    const previousPost = state.thread.posts[0]

    state = updateFirstPost(state, {
      type: 'embed_split_image',
      image: source,
      pieces: [image('piece-1', true), image('piece-2', true)],
    })

    expect(state.thread.posts[0]).toBe(previousPost)
    const media = state.thread.posts[0].embed.media
    expect(media?.type).toBe('gallery')
    if (media?.type !== 'gallery') throw new Error('Missing gallery media')
    expect(media.images).toHaveLength(MAX_GALLERY_IMAGES)
    expect(media.images[0]).toBe(source)
  })
})

describe('composerReducer split_post', () => {
  it('splits an over-limit post into a thread and keeps attachments on the first post', () => {
    let state = createComposerState({
      initText: 'word '.repeat(80).trim(),
      initMention: undefined,
      initImageUris: undefined,
      initQuoteUri: undefined,
      initInteractionSettings: undefined,
    })
    const first = state.thread.posts[0]
    const decoration = {version: 1 as const, stickers: [], tags: true}
    first.decoration = decoration
    first.embed.link = {type: 'link', uri: 'https://example.com'}
    first.labels = ['nudity']
    first.tags = ['tag']
    first.bluemoji = {':wave:': {did: 'did:plc:alice', name: ':wave:'}}
    state = composerReducer(state, {type: 'add_post'})
    const trailingId = state.thread.posts[1].id

    const next = composerReducer(state, {
      type: 'split_post',
      postId: first.id,
    })

    expect(next.thread.posts.at(-1)?.id).toBe(trailingId)
    const splitPosts = next.thread.posts.slice(0, -1)
    expect(splitPosts.length).toBeGreaterThan(1)
    const [splitFirst, ...continuations] = splitPosts
    expect(splitFirst.id).toBe(first.id)
    expect(splitFirst.embed.link?.uri).toBe('https://example.com')
    expect(splitFirst.labels).toEqual(['nudity'])
    expect(splitFirst.tags).toEqual(['tag'])
    expect(splitFirst.decoration).toEqual(decoration)
    for (const post of splitPosts) {
      expect(post.richtext.text.length).toBeGreaterThan(0)
      expect(post.shortenedGraphemeLength).toBeLessThanOrEqual(
        MAX_GRAPHEME_LENGTH,
      )
    }
    for (const post of continuations) {
      expect(post.embed).toEqual({
        quote: undefined,
        media: undefined,
        link: undefined,
      })
      expect(post.labels).toEqual([])
      expect(post.tags).toEqual([])
      expect(post.decoration).toEqual(decoration)
      expect(post.bluemoji).toEqual(first.bluemoji)
    }
    expect(next.activePostIndex).toBe(continuations.length + 1)
    expect(next.isDirty).toBe(true)
  })

  it('ignores split_post for a post within the limit', () => {
    const state = createComposerState({
      initText: 'short post',
      initMention: undefined,
      initImageUris: undefined,
      initQuoteUri: undefined,
      initInteractionSettings: undefined,
    })
    expect(
      composerReducer(state, {
        type: 'split_post',
        postId: state.thread.posts[0].id,
      }),
    ).toBe(state)
  })
})
