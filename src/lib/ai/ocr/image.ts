/**
 * Image pre- and post-processing for the Indra OCR port: the grayscale
 * conversions and resizes of the reference pipeline (numpy and OpenCV), on
 * plain typed arrays so the same code runs in a web worker and in React
 * Native.
 */

import {type GrayImage, type OcrBox} from './types'

/** Detector input height and width must divide by this. */
const INPUT_MULTIPLE = 32

/** Recognizer input: 32 px text height, 20% padding above and below, 30% sideways. */
export const LINE_HEIGHT = 32
const PAD_Y = 0.2
const PAD_X = 0.3

/** Recognizer widths are padded to the timestep stride. */
const WIDTH_MULTIPLE = 8

/**
 * A batch is at least this wide: the classifiers pool their input by 32, and a
 * narrower batch of one crop pooled to zero columns, which ONNX Runtime
 * rejects.
 */
const MIN_BATCH_WIDTH = 32

/** An ink map: 0 is paper, 1 is ink, one row-major plane. */
export type InkLine = {
  ink: Float32Array
  width: number
  height: number
}

/** RGBA pixels (as `expo-image-manipulator` and `jpeg-js` decode them) to grayscale. */
export function rgbaToGray(
  data: Uint8Array,
  width: number,
  height: number,
): GrayImage {
  const out = new Uint8Array(width * height)
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    out[i] =
      (data[j] * 0.299 + data[j + 1] * 0.587 + data[j + 2] * 0.114 + 0.5) | 0
  }
  return {data: out, width, height}
}

/** OpenCV's INTER_LINEAR resize (half-pixel centers). */
function resizeBilinear(
  src: ArrayLike<number>,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): Float32Array {
  const out = new Float32Array(dw * dh)
  const sx = sw / dw
  const sy = sh / dh
  for (let y = 0; y < dh; y++) {
    let fy = (y + 0.5) * sy - 0.5
    if (fy < 0) fy = 0
    let y0 = Math.floor(fy)
    if (y0 > sh - 2) y0 = Math.max(0, sh - 2)
    const wy = fy - y0
    const y1 = Math.min(sh - 1, y0 + 1)
    for (let x = 0; x < dw; x++) {
      let fx = (x + 0.5) * sx - 0.5
      if (fx < 0) fx = 0
      let x0 = Math.floor(fx)
      if (x0 > sw - 2) x0 = Math.max(0, sw - 2)
      const wx = fx - x0
      const x1 = Math.min(sw - 1, x0 + 1)
      const a = src[y0 * sw + x0]
      const b = src[y0 * sw + x1]
      const c = src[y1 * sw + x0]
      const d = src[y1 * sw + x1]
      out[y * dw + x] =
        a + (b - a) * wx + (c - a) * wy + (a - b - c + d) * wx * wy
    }
  }
  return out
}

/** OpenCV's INTER_AREA resize: the average of the covered source pixels. */
function resizeArea(
  src: ArrayLike<number>,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): Float32Array {
  const out = new Float32Array(dw * dh)
  const sx = sw / dw
  const sy = sh / dh
  for (let y = 0; y < dh; y++) {
    const y0 = y * sy
    const y1 = (y + 1) * sy
    const iy0 = Math.floor(y0)
    const iy1 = Math.ceil(y1)
    for (let x = 0; x < dw; x++) {
      const x0 = x * sx
      const x1 = (x + 1) * sx
      const ix0 = Math.floor(x0)
      const ix1 = Math.ceil(x1)
      let sum = 0
      let weight = 0
      for (let yy = iy0; yy < iy1; yy++) {
        const wy = Math.min(yy + 1, y1) - Math.max(yy, y0)
        if (wy <= 0) continue
        const row = Math.min(sh - 1, yy) * sw
        for (let xx = ix0; xx < ix1; xx++) {
          const wx = Math.min(xx + 1, x1) - Math.max(xx, x0)
          if (wx <= 0) continue
          sum += src[row + Math.min(sw - 1, xx)] * wx * wy
          weight += wx * wy
        }
      }
      out[y * dw + x] = sum / weight
    }
  }
  return out
}

function resize(
  src: ArrayLike<number>,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  area: boolean,
): Float32Array {
  if (sw === dw && sh === dh) return Float32Array.from(src)
  return area
    ? resizeArea(src, sw, sh, dw, dh)
    : resizeBilinear(src, sw, sh, dw, dh)
}

/**
 * The detector's input: the page resized so its long side is `longSide`,
 * padded to a multiple of 32 with white, as a float32 ink map (0 = paper).
 * Returns the scale the page was resized by.
 */
export function pageToInput(
  gray: GrayImage,
  longSide: number,
): {input: Float32Array; width: number; height: number; scale: number} {
  const {data, width: w, height: h} = gray
  const scale = longSide / Math.max(h, w)
  const nh = Math.max(1, Math.round(h * scale))
  const nw = Math.max(1, Math.round(w * scale))
  const small = resize(data, w, h, nw, nh, scale < 1)
  const ph = Math.ceil(nh / INPUT_MULTIPLE) * INPUT_MULTIPLE
  const pw = Math.ceil(nw / INPUT_MULTIPLE) * INPUT_MULTIPLE
  const input = new Float32Array(ph * pw)
  for (let y = 0; y < nh; y++) {
    const row = y * nw
    const out = y * pw
    for (let x = 0; x < nw; x++) input[out + x] = 1 - small[row + x] / 255
  }
  return {input, width: pw, height: ph, scale}
}

/** Linear-interpolated percentile `q` of a uint8 sample, from its histogram. */
function percentile(histogram: Float64Array, count: number, q: number): number {
  const cumulative: number[] = []
  let acc = 0
  for (let v = 0; v < 256; v++) {
    acc += histogram[v]
    cumulative.push(acc)
  }
  const search = (target: number) => {
    let lo = 0
    let hi = 256
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cumulative[mid] > target) hi = mid
      else lo = mid + 1
    }
    return lo
  }
  const x = q * (count - 1)
  const i = Math.floor(x)
  const g = x - i
  const lo = search(i)
  const hi = search(Math.min(i + 1, count - 1))
  const d = hi - lo
  return g >= 0.5 ? hi - d * (1 - g) : lo + d * g
}

/**
 * Light text on a dark ground (a banner, a dark table head, a slide): the
 * ground, the median of the line box, lies nearer the dark end than the text
 * does, so the bright tail is the longer one. The recognizer reads dark text on
 * light paper, so such a line is read inverted.
 */
export function isDarkLine(gray: GrayImage, box: OcrBox): boolean {
  const {data, width: W, height: H} = gray
  const x0 = Math.max(0, Math.floor(box[0]))
  const y0 = Math.max(0, Math.floor(box[1]))
  const x1 = Math.min(W, Math.floor(box[2]) + 1)
  const y1 = Math.min(H, Math.floor(box[3]) + 1)
  const histogram = new Float64Array(256)
  let count = 0
  for (let y = y0; y < y1; y++) {
    const row = y * W
    for (let x = x0; x < x1; x++) {
      histogram[data[row + x]]++
      count++
    }
  }
  if (count === 0) return false
  const lo = percentile(histogram, count, 0.02)
  const med = percentile(histogram, count, 0.5)
  const hi = percentile(histogram, count, 0.98)
  return hi - med > 2 * (med - lo) + 8
}

/**
 * One line crop: the box grown by the padding, cut from the page (white
 * outside it), resized to `height * window` rows keeping the aspect ratio, as
 * an ink map. `window` > 1 keeps the text scale and adds the page above and
 * below the line; its middle band is the window-1 crop.
 */
export function cropLine(
  gray: GrayImage,
  box: OcrBox,
  options: {
    height?: number
    padY?: number
    padX?: number
    window?: number
    dark?: boolean
    maxWidth?: number
  } = {},
): InkLine {
  const {
    height: baseHeight = LINE_HEIGHT,
    padY = PAD_Y,
    padX = PAD_X,
    window = 1,
    maxWidth = 4096,
  } = options
  const dark = options.dark ?? isDarkLine(gray, box)
  const {data, width: W, height: H} = gray

  const py = (window * (1 + 2 * padY) - 1) / 2
  const height = baseHeight * window
  const [x0, y0, x1, y1] = box
  const h = Math.max(1, y1 - y0)
  const ix0 = Math.floor(x0 - padX * h)
  const iy0 = Math.floor(y0 - py * h)
  const ix1 = Math.ceil(x1 + padX * h)
  const iy1 = Math.ceil(y1 + py * h)
  const cw = Math.max(1, ix1 - ix0)
  const ch = Math.max(1, iy1 - iy0)
  const sx0 = Math.max(0, ix0)
  const sy0 = Math.max(0, iy0)
  const sx1 = Math.min(W, ix1)
  const sy1 = Math.min(H, iy1)

  const crop = new Float32Array(cw * ch).fill(dark ? 0 : 255)
  for (let y = sy0; y < sy1; y++) {
    const from = y * W
    const to = (y - iy0) * cw - ix0
    for (let x = sx0; x < sx1; x++) crop[to + x] = data[from + x]
  }

  const width = Math.max(
    WIDTH_MULTIPLE,
    Math.min(maxWidth, Math.round((cw * height) / ch)),
  )
  const resized = resize(crop, cw, ch, width, height, ch > height)
  const ink = new Float32Array(resized.length)
  for (let i = 0; i < ink.length; i++) {
    const value = resized[i] / 255
    ink[i] = dark ? value : 1 - value
  }
  return {ink, width, height}
}

/** Right-pads line crops to one width (at least `minWidth`), as a `[B, 1, H, W]` batch. */
export function padLines(
  lines: InkLine[],
  multiple = WIDTH_MULTIPLE,
  minWidth = MIN_BATCH_WIDTH,
): {data: Float32Array; dims: number[]; widths: BigInt64Array} {
  const height = lines[0].height
  let maxWidth = minWidth
  for (const line of lines) maxWidth = Math.max(maxWidth, line.width)
  const width = Math.ceil(maxWidth / multiple) * multiple
  const data = new Float32Array(lines.length * height * width)
  const widths = new BigInt64Array(lines.length)
  lines.forEach((line, i) => {
    const base = i * height * width
    for (let y = 0; y < height; y++) {
      data.set(
        line.ink.subarray(y * line.width, (y + 1) * line.width),
        base + y * width,
      )
    }
    widths[i] = BigInt(line.width)
  })
  return {data, dims: [lines.length, 1, height, width], widths}
}
