import {RichText} from '@bsky/sdk/richtext'

import {MARKDOWN_LINK_PATTERN} from '#/lib/strings/markdown-links'
import {
  applyFacetSyntax,
  parseMarkdownLinks,
  shortenLinks,
} from '#/lib/strings/rich-text-manip'
import {type Decoration, parseTags} from '#/features/decoration/model'

const MARKDOWN_LINK_RE = new RegExp(MARKDOWN_LINK_PATTERN.source)

/**
 * Grapheme length for the char counter. TextInput already ran
 * detectFacetsWithoutResolution (and merged markdown facets) on `rt`, so we
 * only re-parse when markdown link syntax is present - that path rewrites
 * `[text](url)` to display text before measuring. Decoration effect tags are
 * stripped first so they never count against the limit.
 */
export function getShortenedLength(rt: RichText, decoration?: Decoration) {
  if (decoration?.tags) {
    rt = new RichText({text: parseTags(rt.text).text})
    rt.detectFacetsWithoutResolution()
  }
  const parsed = MARKDOWN_LINK_RE.test(rt.text)
    ? parseMarkdownLinks(rt.text)
    : {text: rt.text, facets: []}
  const measuredRt = new RichText({text: parsed.text})
  measuredRt.detectFacetsWithoutResolution()
  measuredRt.facets = [
    ...(measuredRt.facets ?? []).filter(
      facet =>
        !parsed.facets.some(
          markdown =>
            facet.index.byteStart < markdown.index.byteEnd &&
            facet.index.byteEnd > markdown.index.byteStart,
        ),
    ),
    ...(parsed.facets as unknown as NonNullable<typeof measuredRt.facets>),
  ]
  applyFacetSyntax(measuredRt, {removeSyntax: true})
  return shortenLinks(measuredRt, true, parsed.facets).graphemeLength
}
