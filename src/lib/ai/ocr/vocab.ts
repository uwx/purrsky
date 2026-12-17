/**
 * The line recognizer's token vocabulary, from `meta.json`.
 *
 * Class 0 is the CTC blank. Class `i + 1` is `chars[i]`. A token is one
 * character, or one LaTeX command (`\frac`, `\alpha`) inside math.
 */
export type OcrVocab = {
  chars: string[]
}

/**
 * Reads the vocabulary. `meta.json` stores it as a JSON string, but a folder
 * assembled by hand may hold the object directly.
 */
export function parseVocab(
  value: string | {blank?: number; chars: string[]},
): OcrVocab {
  const parsed: {blank?: number; chars: string[]} =
    typeof value === 'string' ? JSON.parse(value) : value
  if (!Array.isArray(parsed.chars)) {
    throw new Error('The OCR model metadata has no vocabulary')
  }
  if (parsed.blank !== undefined && parsed.blank !== 0) {
    throw new Error('Only blank=0 OCR vocabularies are supported')
  }
  return {chars: parsed.chars}
}

/**
 * Token ids (with blanks and repeats already removed) to text. A LaTeX command
 * followed by a letter gets the space LaTeX needs, so `\alpha` + `x` does not
 * read back as `\alphax`.
 */
export function decodeVocab(vocab: OcrVocab, ids: readonly number[]): string {
  const tokens: string[] = []
  for (const id of ids) {
    const token = vocab.chars[id - 1]
    if (id > 0 && token !== undefined) tokens.push(token)
  }

  if (!tokens.some(token => token.length > 1)) return tokens.join('')

  let text = ''
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    text += token
    const next = tokens[i + 1] ?? ''
    if (
      token.length > 2 &&
      token[0] === '\\' &&
      /^[A-Za-z]+$/.test(token.slice(1)) &&
      /^[A-Za-z]$/.test(next[0] ?? '')
    ) {
      text += ' '
    }
  }
  return text
}
