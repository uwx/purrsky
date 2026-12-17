/**
 * Post-processing for LineNet, the line detector: the text-line boxes of one
 * page from the detector's three output maps (line core logit, distance to the
 * top, distance to the bottom), at half the input resolution.
 */

import {type OcrBox} from './types'

/** The detector's output is at half its input resolution. */
export const OUT_STRIDE = 2

/** The core is shorter than the line by this fraction of its height, at each end. */
const CORE_X_SHRINK = 0.15

/** A connected core region smaller than this many output pixels is noise. */
const MIN_AREA = 2

export type DetectedLine = {
  box: OcrBox
  score: number
}

type ComponentStats = {
  left: number
  top: number
  width: number
  height: number
  area: number
}

/** 4-connected components of a binary mask, with bounding boxes. */
function connectedComponents(
  mask: Uint8Array,
  width: number,
  height: number,
): {labels: Int32Array; stats: ComponentStats[]} {
  const labels = new Int32Array(width * height)
  const stats: ComponentStats[] = []
  const stack: number[] = []
  let count = 0

  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || labels[i]) continue
    count++
    let left = width
    let top = height
    let right = 0
    let bottom = 0
    let area = 0
    labels[i] = count
    stack.push(i)
    while (stack.length) {
      const p = stack.pop()!
      const y = (p / width) | 0
      const x = p - y * width
      area++
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
      if (x > 0 && mask[p - 1] && !labels[p - 1]) {
        labels[p - 1] = count
        stack.push(p - 1)
      }
      if (x < width - 1 && mask[p + 1] && !labels[p + 1]) {
        labels[p + 1] = count
        stack.push(p + 1)
      }
      if (y > 0 && mask[p - width] && !labels[p - width]) {
        labels[p - width] = count
        stack.push(p - width)
      }
      if (y < height - 1 && mask[p + width] && !labels[p + width]) {
        labels[p + width] = count
        stack.push(p + width)
      }
    }
    stats.push({
      left,
      top,
      width: right - left + 1,
      height: bottom - top + 1,
      area,
    })
  }
  return {labels, stats}
}

/**
 * The line boxes in input pixels from the detector's output maps, each map
 * `height * width` values. The top and bottom distances are averaged per
 * connected core region, which is robust enough and far cheaper than a median.
 */
export function decodeLines(
  core: Float32Array,
  top: Float32Array,
  bottom: Float32Array,
  height: number,
  width: number,
  threshold = 0.5,
): DetectedLine[] {
  const size = height * width
  const probability = new Float32Array(size)
  const mask = new Uint8Array(size)
  for (let i = 0; i < size; i++) {
    probability[i] = 1 / (1 + Math.exp(-core[i]))
    mask[i] = probability[i] > threshold ? 1 : 0
  }

  const {labels, stats} = connectedComponents(mask, width, height)
  if (stats.length === 0) return []

  const counts = new Float64Array(stats.length + 1)
  const tops = new Float64Array(stats.length + 1)
  const bottoms = new Float64Array(stats.length + 1)
  const scores = new Float64Array(stats.length + 1)
  for (let p = 0; p < size; p++) {
    const label = labels[p]
    if (!label) continue
    const y = (((p / width) | 0) + 0.5) * OUT_STRIDE
    counts[label]++
    tops[label] += y - top[p]
    bottoms[label] += y + bottom[p]
    scores[label] += probability[p]
  }

  const lines: DetectedLine[] = []
  for (let i = 1; i <= stats.length; i++) {
    const stat = stats[i - 1]
    if (stat.area < MIN_AREA) continue
    const count = Math.max(counts[i], 1)
    const y0 = tops[i] / count
    const y1 = bottoms[i] / count
    const lineHeight = Math.max(1, y1 - y0)
    const ex = Math.min(CORE_X_SHRINK * lineHeight, 0.5 * lineHeight)
    lines.push({
      box: [
        stat.left * OUT_STRIDE - ex,
        y0,
        (stat.left + stat.width) * OUT_STRIDE + ex,
        y1,
      ],
      score: scores[i] / count,
    })
  }
  return lines
}

/**
 * Maps input-pixel boxes back to page pixels, clipped to the page, dropping
 * boxes with no area left.
 */
export function scaleBoxes(
  lines: DetectedLine[],
  scale: number,
  width: number,
  height: number,
): DetectedLine[] {
  const out: DetectedLine[] = []
  for (const {box, score} of lines) {
    const x0 = Math.max(0, Math.min(width, box[0] / scale))
    const y0 = Math.max(0, Math.min(height, box[1] / scale))
    const x1 = Math.max(0, Math.min(width, box[2] / scale))
    const y1 = Math.max(0, Math.min(height, box[3] / scale))
    if (x1 - x0 < 1 || y1 - y0 < 1) continue
    out.push({box: [x0, y0, x1, y1], score})
  }
  return out
}
