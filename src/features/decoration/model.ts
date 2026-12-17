import {z} from 'zod'

export const collection = 'wtf.cee.sky.decoration'
const relics = [
  'orbit',
  'disc',
  'cursor',
  'spark',
  'flame',
  'disk',
  'possum',
  'frog',
  'jelly',
  'pigeon',
  'moth',
  'shrimp',
  'boxcat',
  'kickflip',
  'highfive',
  'micdrop',
  'yoyo',
  'airmail',
  'sleepycrt',
  'dialup',
  'hourglass',
  'zipfile',
  'trackball',
  'popup',
  'potion',
  'lavalamp',
] as const
const pixelLoops = ['shredbones', 'flagger', 'poptoast'] as const
const studioLoops = ['discobones', 'jackhammer', 'saucer'] as const
export const animatedStickers = new Set<string>([...pixelLoops, ...studioLoops])
export const stickerIds = [...relics, ...pixelLoops, ...studioLoops] as const
export const presetColors = {
  nebula: '#32264f',
  mint: '#c6f1d2',
  apricot: '#ffd3ad',
}
const hex = z.string().regex(/^#[0-9a-f]{6}$/i)
const gradient = z.object({
  from: hex,
  to: hex,
  angle: z.number().int().min(0).max(360),
})
const background = z.union([z.enum(['nebula', 'mint', 'apricot']), hex])
const coordinate = z.number().int().min(0).max(100)
export const effects = [
  'wave',
  'blink',
  'rainbow',
  'marquee',
  'wiggle',
  'sparkle',
] as const
export type Effect = (typeof effects)[number]
const effect = z.enum(effects)
const tagPattern = new RegExp(`<(/?)(${effects.join('|')})>`, 'g')
const range = z.object({
  start: z.number().int().min(0).max(12000),
  end: z.number().int().positive().max(12000),
  effect,
})
const schema = z.object({
  version: z.literal(1),
  background: background.optional(),
  gradient: gradient.optional(),
  gradientPreset: z.enum(['aurora', 'sunset', 'chrome']).optional(),
  textColor: hex.optional(),
  iconColor: hex.optional(),
  borderColor: hex.optional(),
  font: z.enum(['storybook', 'terminal']).optional(),
  stickers: z
    .array(
      z.object({
        id: z.enum(stickerIds),
        x: coordinate,
        y: coordinate,
      }),
    )
    .max(12),
  tags: z.boolean().optional(),
  ranges: z.array(range).max(100).optional(),
})
export type Decoration = z.infer<typeof schema>
export type Range = z.infer<typeof range>
export const empty: Decoration = {version: 1, stickers: []}

export function readDecoration(record: unknown) {
  if (!record || typeof record !== 'object' || !(collection in record))
    return undefined
  const result = schema.safeParse(record[collection])
  return result.success ? result.data : undefined
}

export function hasDecoration(d: Decoration | undefined) {
  return !!(
    d &&
    (d.gradientPreset ||
      d.gradient ||
      d.textColor ||
      d.iconColor ||
      d.borderColor ||
      d.background ||
      d.font ||
      d.stickers.length ||
      d.tags ||
      d.ranges?.length)
  )
}

/** Only balanced, explicitly enabled authoring tags are interpreted. */
export function parseTags(source: string) {
  const tokens = Array.from(source.matchAll(tagPattern))
  const stack: number[] = []
  const paired = new Set<number>()
  for (const [i, token] of tokens.entries()) {
    if (!token[1]) {
      stack.push(i)
    } else if (
      stack.length &&
      tokens[stack[stack.length - 1]][2] === token[2]
    ) {
      paired.add(stack.pop()!)
      paired.add(i)
    }
  }
  let text = '',
    cursor = 0
  const ranges: Range[] = []
  const active: Effect[] = []
  for (const i of [...paired].sort((a, b) => a - b)) {
    const token = tokens[i]
    const start = text.length
    text += source.slice(cursor, token.index)
    const current = active[active.length - 1]
    if (current && text.length > start && ranges.length < 100)
      ranges.push({start, end: text.length, effect: current})
    if (token[1]) active.pop()
    else active.push(token[2] as Effect)
    cursor = token.index + token[0].length
  }
  return {text: text + source.slice(cursor), ranges}
}

/** Match effect runs after the normal post pipeline trims and shortens links. */
export function snapshot(
  d: Decoration,
  source: string,
  finalText: string,
): Decoration | undefined {
  const {tags, ranges: _old, ...style} = d
  // Older saved drafts can still carry per-sticker motion.
  style.stickers = d.stickers.map(({id, x, y}) => ({id, x, y}))
  if (!tags) return hasDecoration(style) ? style : undefined
  const parsed = parseTags(source)
  // The post pipeline can trim leading blank lines or trailing whitespace
  // inside an effect. Clip ranges to the surviving text in that case.
  const offset = parsed.text.indexOf(finalText)
  if (
    offset >= 0 &&
    !parsed.text.slice(0, offset).trim() &&
    !parsed.text.slice(offset + finalText.length).trim()
  ) {
    const ranges = parsed.ranges
      .map(r => ({
        effect: r.effect,
        start: Math.max(0, r.start - offset),
        end: Math.min(finalText.length, r.end - offset),
      }))
      .filter(r => r.start < r.end)
    const result = ranges.length ? {...style, ranges} : style
    return hasDecoration(result) ? result : undefined
  }
  const ranges: Range[] = []
  let cursor = 0,
    prior = 0
  for (const run of parsed.ranges) {
    const prefix = parsed.text.slice(prior, run.start)
    if (finalText.startsWith(prefix, cursor)) cursor += prefix.length
    const phrase = parsed.text.slice(run.start, run.end)
    const start = finalText.indexOf(phrase, cursor)
    prior = run.end
    if (start < 0) continue
    cursor = start + phrase.length
    ranges.push({effect: run.effect, start, end: cursor})
  }
  const result = ranges.length ? {...style, ranges} : style
  return hasDecoration(result) ? result : undefined
}

export function colorFor(background: Decoration['background']) {
  if (!background) return undefined
  return background in presetColors
    ? presetColors[background as keyof typeof presetColors]
    : background
}

export function darkInk(color: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179
}
