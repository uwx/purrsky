/**
 * Greedy CTC decoding of the line recognizer's output, with the same
 * confidence the reference pipeline reports: the mean probability of the best
 * class over the kept frames.
 */

import {decodeVocab, type OcrVocab} from './vocab'

export type CtcReading = {
  text: string
  /** Mean of the kept frames' peak probability; 0 when no frame was kept. */
  confidence: number
  ids: number[]
}

/**
 * Reads one line.
 *
 * @param ids class ids, `timesteps` values (0 is the CTC blank)
 * @param logits raw logits, `timesteps * classes` values, row-major
 */
export function ctcGreedy(
  ids: ArrayLike<number | bigint>,
  logits: ArrayLike<number>,
  timesteps: number,
  classes: number,
  vocab: OcrVocab,
): CtcReading {
  const kept: number[] = []
  for (let t = 0; t < timesteps; t++) {
    const id = Number(ids[t])
    if (id !== 0 && (t === 0 || id !== Number(ids[t - 1]))) kept.push(t)
  }

  let confidence = 0
  for (const t of kept) {
    const base = t * classes
    let max = -Infinity
    for (let c = 0; c < classes; c++) {
      const value = logits[base + c]
      if (value > max) max = value
    }
    let sum = 0
    for (let c = 0; c < classes; c++) sum += Math.exp(logits[base + c] - max)
    confidence += 1 / sum
  }
  if (kept.length) confidence /= kept.length

  const tokens = kept.map(t => Number(ids[t]))
  return {text: decodeVocab(vocab, tokens), confidence, ids: tokens}
}
