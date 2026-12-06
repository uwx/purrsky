/** A run of rendered Markdown: prose for the inline renderer, or a fenced block. */
export type MarkdownPart =
  | {type: 'prose'; html: string}
  | {type: 'code'; code: string; language: string}

/**
 * Splits rendered Markdown HTML into prose and fenced code.
 *
 * `markdown-it` with `html: false` emits `<pre><code class="language-x">`
 * only for fences, so a `<pre>` boundary is a reliable split and no HTML needs
 * to be written by hand.
 */
export function splitMarkdown(html: string): MarkdownPart[] {
  const parts: MarkdownPart[] = []
  const pattern = /<pre><code(?: class="language-([^"]*)")?>([\s\S]*?)<\/code><\/pre>/g
  let cursor = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(html))) {
    if (match.index > cursor) {
      parts.push({type: 'prose', html: html.slice(cursor, match.index)})
    }
    parts.push({
      type: 'code',
      code: decodeEntities(match[2]).replace(/\n$/, ''),
      language: match[1]?.trim() || 'text',
    })
    cursor = match.index + match[0].length
  }
  if (cursor < html.length) {
    parts.push({type: 'prose', html: html.slice(cursor)})
  }
  /*
   * The renderer leaves the newline after each `</pre>` behind. A prose run
   * with no visible text would render as an empty gap, so it is dropped here
   * rather than left for the inline renderer to produce nothing from.
   */
  return parts.filter(
    part => part.type === 'code' || part.html.replace(/\s/g, '').length > 0,
  )
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

