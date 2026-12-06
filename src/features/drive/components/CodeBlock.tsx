import {View} from 'react-native'

import {atoms as a, tokens, useTheme} from '#/alf'
import {HighlightedCode} from '#/components/HighlightedCode'

/**
 * A code block with the padding its own tint needs.
 *
 * `HighlightedCode` paints `contrast_25` behind the text but has no padding, so
 * used alone its background starts exactly where the glyphs do and abuts the
 * page edge. This wraps it in a padded, rounded surface and turns the text's own
 * background off, so the tint belongs to the block rather than to each line.
 */
export function CodeBlock({
  code,
  language,
}: {
  code: string
  language: string
}) {
  const t = useTheme()
  return (
    <View
      style={[
        a.rounded_md,
        {
          backgroundColor: t.palette.contrast_25,
          paddingHorizontal: tokens.space.md,
          paddingVertical: tokens.space.sm,
        },
      ]}>
      <HighlightedCode
        code={code}
        language={language}
        selectable
        style={{backgroundColor: 'transparent'}}
      />
    </View>
  )
}
