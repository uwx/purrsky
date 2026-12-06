import {View} from 'react-native'
import markdownit from 'markdown-it'

import {htmlToSegments, segmentsToText} from '#/lib/strings/bridged-html'
import {atoms as a} from '#/alf'
import {RichText} from '#/components/RichText'
import {CodeBlock} from './CodeBlock'
import {splitMarkdown} from './splitMarkdown'

const markdown = markdownit({html: false, linkify: true, breaks: true})

/**
 * A Markdown paste, rendered block by block.
 *
 * Fenced code gets a padded, tinted block of its own. Feeding the whole
 * document to `htmlToSegments` instead would flatten a fence into an inline run
 * marked `code`, which `RichText` renders as tinted text with no wrapper, so it
 * sat flush against its own background. Prose still goes through that shared
 * sanitizer, keeping links, tags and emphasis as they are everywhere else.
 */
export function MarkdownPaste({text}: {text: string}) {
  const parts = splitMarkdown(markdown.render(text))
  return (
    <View style={[a.gap_md]}>
      {parts.map((part, index) =>
        part.type === 'code' ? (
          <CodeBlock
            key={index}
            code={part.code}
            language={part.language}
          />
        ) : (
          <Prose key={index} html={part.html} />
        ),
      )}
    </View>
  )
}

function Prose({html}: {html: string}) {
  const segments = htmlToSegments(html)
  if (!segments.length) return null
  return <RichText value={segmentsToText(segments)} htmlSegments={segments} />
}

