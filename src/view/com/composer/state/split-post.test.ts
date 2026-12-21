import {type Decoration, parseTags} from '#/features/decoration/model'
import {getShortenedLength} from './shortened-length'
import {
  createComposerRichText,
  type SplitPostChunk,
  splitPostContent,
} from './split-post'

const LIMIT = 300

function split(
  text: string,
  options?: {decoration?: Decoration; limit?: number},
): SplitPostChunk[] {
  return splitPostContent({
    richtext: createComposerRichText(text),
    decoration: options?.decoration,
    limit: options?.limit ?? LIMIT,
  })
}

function texts(chunks: SplitPostChunk[]) {
  return chunks.map(chunk => chunk.richtext.text)
}

function expectFits(chunks: SplitPostChunk[], decoration?: Decoration) {
  for (const chunk of chunks) {
    expect(chunk.shortenedGraphemeLength).toBeLessThanOrEqual(LIMIT)
    expect(
      getShortenedLength(chunk.richtext, decoration),
    ).toBeLessThanOrEqual(LIMIT)
  }
}

it('leaves a post within the limit untouched', () => {
  const richtext = createComposerRichText('short post')
  const chunks = splitPostContent({richtext, limit: LIMIT})
  expect(chunks).toHaveLength(1)
  expect(chunks[0].richtext).toBe(richtext)
})

it('prefers paragraph boundaries and packs full paragraphs', () => {
  const a = 'a'.repeat(120)
  const b = 'b'.repeat(120)
  const c = 'c'.repeat(120)
  const chunks = split(`${a}\n\n${b}\n\n${c}`)

  expect(texts(chunks)).toEqual([`${a}\n\n${b}`, c])
  expectFits(chunks)
})

it('splits at sentence boundaries before words', () => {
  const sentence = 'The quick brown fox jumps over the lazy dog. '
  const text = sentence.repeat(12).trim()
  const chunks = split(text)

  expect(chunks.length).toBeGreaterThan(1)
  expectFits(chunks)
  for (const textChunk of texts(chunks)) {
    expect(textChunk.endsWith('.')).toBe(true)
    expect(textChunk.startsWith('The quick')).toBe(true)
  }
  expect(texts(chunks).join(' ')).toBe(text)
})

it('splits at word boundaries without breaking words', () => {
  const words = Array.from({length: 150}, (_, i) => `word${i}`)
  const text = words.join(' ')
  const chunks = split(text)

  expect(chunks.length).toBeGreaterThan(1)
  expectFits(chunks)
  for (const textChunk of texts(chunks)) {
    expect(textChunk.startsWith(' ')).toBe(false)
    expect(textChunk.endsWith(' ')).toBe(false)
  }
  expect(texts(chunks).join(' ')).toBe(text)
})

it('falls back to grapheme boundaries when a token exceeds the limit', () => {
  const text = 'x'.repeat(650)
  const chunks = split(text)

  expect(texts(chunks).map(textChunk => textChunk.length)).toEqual([
    300, 300, 50,
  ])
  expect(texts(chunks).join('')).toBe(text)
  expectFits(chunks)
})

it('falls back to grapheme boundaries without splitting emoji clusters', () => {
  const emoji = '👩🏽‍💻'
  const text = emoji.repeat(350)
  const chunks = split(text)

  expect(chunks.map(chunk => chunk.shortenedGraphemeLength)).toEqual([300, 50])
  expect(texts(chunks).join('')).toBe(text)
  expect(chunks.every(chunk => chunk.richtext.text === emoji.repeat(chunk.shortenedGraphemeLength))).toBe(true)
  expectFits(chunks)
})

it('keeps a URL intact at a split boundary', () => {
  const prefix = 'word '.repeat(57).trim()
  const url = `https://example.com/${'x'.repeat(120)}`
  const chunks = split(`${prefix} ${url}`)

  expect(texts(chunks)).toEqual([prefix, url])
  expectFits(chunks)
})

it('keeps a Markdown link intact at a split boundary', () => {
  const prefix = 'word '.repeat(60).trim()
  const link = `[this link](https://example.com/${'x'.repeat(100)})`
  const chunks = split(`${prefix} ${link}`)

  expect(texts(chunks)).toEqual([prefix, link])
  expectFits(chunks)
})

it('keeps a mention intact at a split boundary', () => {
  const prefix = 'word '.repeat(59).trim()
  const mention = '@alice.bsky.social'
  const rest = 'more words here'
  const chunks = split(`${prefix} ${mention} ${rest}`)

  expect(texts(chunks)).toEqual([prefix, `${mention} ${rest}`])
  expect(
    chunks[1].richtext.facets?.some(facet =>
      facet.features.some(
        feature => feature.$type === 'app.bsky.richtext.facet#mention',
      ),
    ),
  ).toBe(true)
  expectFits(chunks)
})

it('does not emit an empty post for trailing decoration-only remainder', () => {
  const decoration: Decoration = {version: 1, stickers: [], tags: true}
  const content = 'a'.repeat(LIMIT)
  const chunks = split(`<wave>${content} </wave>`, {decoration})

  expect(chunks).toHaveLength(1)
  expect(chunks[0].richtext.text).toBe(`<wave>${content}</wave>`)
  expectFits(chunks, decoration)
})

it('closes and reopens decoration tags across a split', () => {
  const decoration: Decoration = {version: 1, stickers: [], tags: true}
  const content = 'word '.repeat(70).trim()
  const chunks = split(`<wave>${content}</wave>`, {decoration})

  expect(chunks.length).toBeGreaterThan(1)
  expectFits(chunks, decoration)
  for (const textChunk of texts(chunks)) {
    expect(textChunk.startsWith('<wave>')).toBe(true)
    expect(textChunk.endsWith('</wave>')).toBe(true)
    expect(textChunk.match(/<wave>/g)?.length).toBe(
      textChunk.match(/<\/wave>/g)?.length,
    )
  }
  expect(chunks.map(chunk => parseTags(chunk.richtext.text).text).join(' ')).toBe(
    content,
  )
})
