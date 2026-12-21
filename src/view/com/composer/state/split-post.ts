import {RichText} from '@bsky/sdk/richtext'
import {splitGraphemes} from 'unicode-segmenter/grapheme'

import {formattingIn} from '#/lib/strings/formatting'
import {
  ESCAPED_MARKDOWN_LINK_PATTERN,
  MARKDOWN_LINK_PATTERN,
} from '#/lib/strings/markdown-links'
import {
  applyFacetSyntax,
  applyMarkdownLinkFacets,
} from '#/lib/strings/rich-text-manip'
import {type BluemojiRef} from '#/features/bluemoji/util'
import {
  type Decoration,
  effects,
  parseTags,
} from '#/features/decoration/model'
import {getShortenedLength} from './shortened-length'

type Range = {start: number; end: number}
type TagToken = Range & {closing: boolean; effect: string}
type TagSpan = {open: TagToken; close: TagToken}
type BreakKind = 'paragraph' | 'line' | 'sentence' | 'clause' | 'whitespace'

const BREAK_RANK: Record<BreakKind, number> = {
  paragraph: 5,
  line: 4,
  sentence: 3,
  clause: 2,
  whitespace: 1,
}

const SENTENCE_END = /[.!?…]/
const CJK_SENTENCE_END = /[。！？]/
const CLAUSE_END = /[,;:—–]/
const CJK_CLAUSE_END = /[，；：、]/
const TRAILING_PUNCTUATION = /["'”’»)\]）】」』]/

export type SplitPostChunk = {
  richtext: RichText
  shortenedGraphemeLength: number
}

/**
 * Builds a post's editable richtext from plain source text the same way the
 * composer's text input does as the user types.
 */
export function createComposerRichText(text: string): RichText {
  const richtext = new RichText({text})
  richtext.detectFacetsWithoutResolution()
  applyMarkdownLinkFacets(richtext)
  applyFacetSyntax(richtext)
  return richtext
}

/**
 * Splits an over-limit post into chunks that each fit the limit, preferring
 * paragraph, line, sentence, clause and word boundaries in that order and
 * falling back to a grapheme boundary only when a single token is too long.
 *
 * Facets, Markdown constructs, custom emoji and decoration tags are kept
 * intact: decoration effects spanning a cut are closed and reopened around it.
 */
export function splitPostContent({
  richtext,
  decoration,
  bluemoji,
  limit,
}: {
  richtext: RichText
  decoration?: Decoration
  bluemoji?: Record<string, BluemojiRef>
  limit: number
}): SplitPostChunk[] {
  const text = richtext.text
  const totalLength = getShortenedLength(richtext, decoration)
  if (totalLength <= limit) {
    return [{richtext, shortenedGraphemeLength: totalLength}]
  }

  const tagSpans = decoration?.tags ? getTagSpans(text) : []
  const ranges = mergeRanges(
    protectedRanges({richtext, text, decoration, bluemoji}),
  )
  const boundaries = getGraphemeBoundaries(text)
  const allowedBoundaries = boundaries.filter(
    position => !isProtected(ranges, position),
  )

  const balancedChunk = (start: number, end: number) =>
    balancedText({text, start, end, spans: tagSpans})

  const chunks: SplitPostChunk[] = []
  let start = skipWhitespace(text, 0)
  while (start < text.length) {
    const measureTo = (end: number) =>
      getShortenedLength(
        new RichText({text: balancedChunk(start, end)}),
        decoration,
      )

    if (measureTo(text.length) <= limit) {
      const chunkText = balancedChunk(start, text.length)
      if (chunkText) {
        const chunkRt = createComposerRichText(chunkText)
        chunks.push({
          richtext: chunkRt,
          shortenedGraphemeLength: getShortenedLength(chunkRt, decoration),
        })
      }
      break
    }

    const maxFit = findMaxFit({
      allowedBoundaries,
      start,
      measureTo,
      limit,
    })
    const cut =
      maxFit === undefined
        ? findHardCut({boundaries, start, measureTo, limit})
        : findLogicalCut({
            text,
            boundaries,
            start,
            maxFit,
            ranges,
          }) ?? maxFit

    if (cut === undefined || cut <= start) {
      // The caller keeps the original post when nothing can be split.
      break
    }

    const chunkText = balancedChunk(start, cut)
    if (chunkText) {
      const chunkRt = createComposerRichText(chunkText)
      chunks.push({
        richtext: chunkRt,
        shortenedGraphemeLength: getShortenedLength(chunkRt, decoration),
      })
    }
    start = skipWhitespace(text, cut)
  }

  if (chunks.length === 0) {
    return [{richtext, shortenedGraphemeLength: totalLength}]
  }
  if (chunks.length === 1 && chunks[0].richtext.text === text) {
    return [{richtext, shortenedGraphemeLength: totalLength}]
  }
  return chunks
}

function getTagTokens(text: string): TagToken[] {
  const pattern = new RegExp(`<(\\/?)(${effects.join('|')})>`, 'g')
  const tokens: TagToken[] = []
  for (const match of text.matchAll(pattern)) {
    tokens.push({
      start: match.index,
      end: match.index + match[0].length,
      closing: match[1] === '/',
      effect: match[2],
    })
  }
  return tokens
}

/** Pairs effect tags exactly as parseTags does, so unpaired tags stay literal. */
function getTagSpans(text: string): TagSpan[] {
  const tokens = getTagTokens(text)
  const stack: number[] = []
  const pairs: [number, number][] = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (!token.closing) {
      stack.push(i)
    } else {
      const openIndex = stack[stack.length - 1]
      if (openIndex !== undefined && tokens[openIndex].effect === token.effect) {
        stack.pop()
        pairs.push([openIndex, i])
      }
    }
  }
  return pairs
    .map(([open, close]) => ({open: tokens[open], close: tokens[close]}))
    .sort((a, b) => a.open.start - b.open.start)
}

function balancedText({
  text,
  start,
  end,
  spans,
}: {
  text: string
  start: number
  end: number
  spans: TagSpan[]
}): string {
  const raw = text.slice(start, end).trim()
  if (!raw) return ''
  if (!spans.length) return raw
  const activeAtStart = spans.filter(
    span => span.open.end <= start && span.close.start >= start,
  )
  const activeAtEnd = spans.filter(
    span => span.open.end <= end && span.close.start >= end,
  )
  const balanced =
    activeAtStart
      .map(span => text.slice(span.open.start, span.open.end))
      .join('') +
    raw +
    activeAtEnd
      .slice()
      .reverse()
      .map(span => text.slice(span.close.start, span.close.end))
      .join('')
  return parseTags(balanced).text.trim() ? balanced : ''
}

function protectedRanges({
  richtext,
  text,
  decoration,
  bluemoji,
}: {
  richtext: RichText
  text: string
  decoration?: Decoration
  bluemoji?: Record<string, BluemojiRef>
}): Range[] {
  const ranges: Range[] = []
  const linked: Range[] = []

  const addFacet = (
    rt: RichText,
    index: {byteStart: number; byteEnd: number},
  ) => {
    const start = rt.unicodeText.slice(0, index.byteStart).length
    const end = rt.unicodeText.slice(0, index.byteEnd).length
    if (start < end) {
      ranges.push({start, end})
      linked.push({start, end})
    }
  }
  for (const facet of richtext.facets ?? []) addFacet(richtext, facet.index)
  const detected = createComposerRichText(text)
  for (const facet of detected.facets ?? []) addFacet(detected, facet.index)

  for (const pattern of [
    MARKDOWN_LINK_PATTERN,
    ESCAPED_MARKDOWN_LINK_PATTERN,
  ]) {
    const re = new RegExp(pattern.source, 'g')
    for (const match of text.matchAll(re)) {
      ranges.push({start: match.index, end: match.index + match[0].length})
    }
  }

  const formatting = formattingIn(text, linked)
  for (const format of formatting.formats) {
    ranges.push({
      start: Math.max(0, format.start - format.marker),
      end: Math.min(text.length, format.end + format.marker),
    })
  }
  for (const block of formatting.blocks) {
    ranges.push({start: block.start, end: block.end})
  }
  for (const escape of formatting.escapes) {
    ranges.push({start: escape, end: Math.min(text.length, escape + 2)})
  }
  for (const match of text.matchAll(/\\[\s\S]/g)) {
    ranges.push({start: match.index, end: match.index + match[0].length})
  }
  for (const match of text.matchAll(/<[^<>\n]+>/g)) {
    ranges.push({start: match.index, end: match.index + match[0].length})
  }
  for (const match of text.matchAll(/:[^\s:]{1,128}:/gu)) {
    ranges.push({start: match.index, end: match.index + match[0].length})
  }
  for (const name of Object.keys(bluemoji ?? {})) {
    let index = text.indexOf(name)
    while (index !== -1) {
      ranges.push({start: index, end: index + name.length})
      index = text.indexOf(name, index + 1)
    }
  }
  if (decoration?.tags) {
    for (const token of getTagTokens(text)) {
      ranges.push({start: token.start, end: token.end})
    }
  }
  return ranges
}

function mergeRanges(ranges: Range[]): Range[] {
  const sorted = ranges
    .filter(range => range.end > range.start)
    .sort((a, b) => a.start - b.start || a.end - b.end)
  const merged: Range[] = []
  for (const range of sorted) {
    const last = merged[merged.length - 1]
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end)
    } else {
      merged.push({...range})
    }
  }
  return merged
}

function isProtected(ranges: Range[], position: number): boolean {
  for (const range of ranges) {
    if (position <= range.start) return false
    if (position < range.end) return true
  }
  return false
}

function getGraphemeBoundaries(text: string): number[] {
  const boundaries = [0]
  let offset = 0
  for (const grapheme of splitGraphemes(text)) {
    offset += grapheme.length
    boundaries.push(offset)
  }
  return boundaries
}

function skipWhitespace(text: string, start: number): number {
  let end = start
  while (end < text.length && isWhitespace(text[end])) end++
  return end
}

function upperBound(values: number[], target: number): number {
  let lo = 0
  let hi = values.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (values[mid] <= target) lo = mid + 1
    else hi = mid
  }
  return lo
}

function findMaxFit({
  allowedBoundaries,
  start,
  measureTo,
  limit,
}: {
  allowedBoundaries: number[]
  start: number
  measureTo: (end: number) => number
  limit: number
}): number | undefined {
  let lo = upperBound(allowedBoundaries, start)
  let hi = allowedBoundaries.length - 1
  let best: number | undefined
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const position = allowedBoundaries[mid]
    if (measureTo(position) <= limit) {
      best = position
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return best
}

function findHardCut({
  boundaries,
  start,
  measureTo,
  limit,
}: {
  boundaries: number[]
  start: number
  measureTo: (end: number) => number
  limit: number
}): number | undefined {
  let best: number | undefined
  for (const position of boundaries) {
    if (position <= start) continue
    if (measureTo(position) <= limit) {
      best = position
    } else if (best !== undefined) {
      break
    }
  }
  return best
}

function isWhitespace(char: string | undefined): boolean {
  return char !== undefined && /\s/.test(char)
}

function classifyBreak(text: string, position: number): BreakKind | undefined {
  let kind: BreakKind | undefined

  if (
    isWhitespace(text[position]) &&
    (position === 0 || !isWhitespace(text[position - 1]))
  ) {
    let newlines = 0
    for (let i = position; i < text.length && isWhitespace(text[i]); i++) {
      if (text[i] === '\n') newlines++
    }
    kind =
      newlines >= 2 ? 'paragraph' : newlines === 1 ? 'line' : 'whitespace'
  }

  let before = position - 1
  while (before >= 0 && TRAILING_PUNCTUATION.test(text[before])) before--
  if (before >= 0) {
    const char = text[before]
    const after = text[position]
    const followedBySpace = after === undefined || isWhitespace(after)
    let punctuationKind: BreakKind | undefined
    if (CJK_SENTENCE_END.test(char)) {
      punctuationKind = 'sentence'
    } else if (SENTENCE_END.test(char) && followedBySpace) {
      punctuationKind = 'sentence'
    } else if (CJK_CLAUSE_END.test(char)) {
      punctuationKind = 'clause'
    } else if (CLAUSE_END.test(char) && followedBySpace) {
      punctuationKind = 'clause'
    }
    if (
      punctuationKind &&
      (!kind || BREAK_RANK[punctuationKind] > BREAK_RANK[kind])
    ) {
      kind = punctuationKind
    }
  }

  return kind
}

function findLogicalCut({
  text,
  boundaries,
  start,
  maxFit,
  ranges,
}: {
  text: string
  boundaries: number[]
  start: number
  maxFit: number
  ranges: Range[]
}): number | undefined {
  let bestKind: BreakKind | undefined
  let bestPosition: number | undefined
  for (const position of boundaries) {
    if (position <= start) continue
    if (position > maxFit) break
    if (isProtected(ranges, position)) continue
    const kind = classifyBreak(text, position)
    if (!kind) continue
    if (!bestKind || BREAK_RANK[kind] >= BREAK_RANK[bestKind]) {
      bestKind = kind
      bestPosition = position
    }
  }
  return bestPosition
}
