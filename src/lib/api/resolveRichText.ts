import {type Client} from '@atproto/lex'
import {RichText} from '@bsky/sdk/richtext'

import {type BluemojiItem, detectBluemojiFacets} from '#/features/bluemoji/util'
import {
  applyFacetSyntax,
  parseMarkdownLinks,
  resolveSyntaxMentions,
  shortenLinks,
  stripInvalidMentions,
} from '#/lib/strings/rich-text-manip'

/**
 * Prepare user-entered post text for submission: trim leading
 * whitespace-only lines (without breaking ASCII art), trim trailing
 * whitespace, clean newlines, resolve Markdown links, detect and resolve
 * facets through the appview, convert bluemoji aliases, apply backslash and
 * angle syntax, shorten links, and strip mentions that did not resolve to a
 * DID.
 *
 * This is intentionally UI-free so every write path (the current composer
 * and the thread planner) shares one normalization policy.
 */
export async function resolveRichText({
  appviewClient,
  text,
  lookupEmoji,
  syntax = false,
}: {
  appviewClient: Client
  text: string
  lookupEmoji?: (name: string) => Promise<BluemojiItem | null>
  /**
   * Apply Witchsky's extended markdown links, bluemoji aliases, formatting
   * syntax and angle brackets. Left off for callers that post plain text.
   */
  syntax?: boolean
}): Promise<RichText> {
  const trimmedText = text
    // Trim leading whitespace-only lines (but don't break ASCII art).
    .replace(/^(\s*\n)+/, '')
    // Trim any trailing whitespace.
    .trimEnd()
  if (!syntax) {
    let rt = new RichText({text: trimmedText}, {cleanNewlines: true})
    await rt.detectFacets(appviewClient)
    rt = shortenLinks(rt)
    rt = stripInvalidMentions(rt)
    return rt
  }

  const {text: parsedText, facets: markdownFacets} = parseMarkdownLinks(
    new RichText({text: trimmedText}, {cleanNewlines: true}).text,
  )
  let rt = new RichText({text: parsedText})
  await rt.detectFacets(appviewClient)

  if (markdownFacets.length > 0) {
    const nonOverlapping = (rt.facets || []).filter(f => {
      return !markdownFacets.some(mf => {
        return (
          (f.index.byteStart >= mf.index.byteStart &&
            f.index.byteStart < mf.index.byteEnd) ||
          (f.index.byteEnd > mf.index.byteStart &&
            f.index.byteEnd <= mf.index.byteEnd) ||
          (mf.index.byteStart >= f.index.byteStart &&
            mf.index.byteStart < f.index.byteEnd)
        )
      })
    })
    rt.facets = [...nonOverlapping, ...markdownFacets].sort(
      (a, b) => a.index.byteStart - b.index.byteStart,
    ) as typeof rt.facets
  }

  if (lookupEmoji) {
    await detectBluemojiFacets(rt, lookupEmoji)
  }
  rt = applyFacetSyntax(rt, {removeSyntax: true})
  await resolveSyntaxMentions(rt, appviewClient)

  if (rt.facets?.length === 0) {
    delete rt.facets
  }

  rt = shortenLinks(rt, true, markdownFacets)
  rt = stripInvalidMentions(rt)
  return rt
}
