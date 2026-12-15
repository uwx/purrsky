/**
 * Configuration for the web-only oneko cat.
 *
 * The persisted preferences (`#/state/persisted` `oneko`) stay loose on
 * purpose - plain numbers and free-form strings, so ranges can change
 * without a schema migration. This module is where they are validated and
 * clamped into the exact options handed to the oneko engine, following the
 * ranges the upstream playground suggests (https://oneko.dhrv.pw/docs).
 */

export interface OnekoPrefs {
  enabled: boolean
  skin: string
  spriteSrc: string
  scale: number
  opacity: number
  hueRotate: number
  speed: number
  followCursor: boolean
  sleepEnabled: boolean
  freerunChance: number
  bubbleEnabled: boolean
  bubbleChance: number
  /** Newline-separated custom thoughts; empty means the built-in ones. */
  bubbleText: string
  meow: boolean
  volume: number
  laserPointer: boolean
  seasonal: boolean
  pettable: boolean
  grabbable: boolean
  treats: boolean
  napWhileTyping: boolean
  followFocus: boolean
  perchOnHover: boolean
  timeOfDay: boolean
  affection: boolean
}

/**
 * Mirrors the `oneko` defaults in `#/state/persisted` (`schema.ts`). Keep the
 * two in sync; `resolveOnekoPrefs` falls back to these for missing fields.
 */
export const DEFAULT_ONEKO_PREFS: OnekoPrefs = {
  enabled: false,
  skin: 'classic',
  spriteSrc: '',
  scale: 1,
  opacity: 1,
  hueRotate: 0,
  speed: 10,
  followCursor: true,
  sleepEnabled: true,
  freerunChance: 0.06,
  bubbleEnabled: true,
  bubbleChance: 0.5,
  bubbleText: '',
  meow: false,
  volume: 0.5,
  laserPointer: false,
  seasonal: true,
  pettable: true,
  grabbable: false,
  treats: false,
  napWhileTyping: false,
  followFocus: false,
  perchOnHover: false,
  timeOfDay: false,
  affection: false,
}

/**
 * The 24 bundled coats, in upstream catalog order. Ids must match the skin
 * ids the oneko engine accepts; names are display labels for the picker.
 */
export const ONEKO_SKINS: readonly {id: string; name: string}[] = [
  {id: 'classic', name: 'Classic'},
  {id: 'black', name: 'Black'},
  {id: 'gray', name: 'Gray'},
  {id: 'calico', name: 'Calico'},
  {id: 'tora', name: 'Tora'},
  {id: 'catppuccin', name: 'Catppuccin'},
  {id: 'ghost', name: 'Ghost'},
  {id: 'silver', name: 'Silver'},
  {id: 'spirit', name: 'Spirit'},
  {id: 'valentine', name: 'Valentine'},
  {id: 'maia', name: 'Maia'},
  {id: 'vaporwave', name: 'Vaporwave'},
  {id: 'ginger', name: 'Ginger'},
  {id: 'sage', name: 'Sage'},
  {id: 'siamese', name: 'Siamese'},
  {id: 'strawberry-milk', name: 'Strawberry Milk'},
  {id: 'blue-frost', name: 'Blue Frost'},
  {id: 'lavender', name: 'Lavender'},
  {id: 'tuxedo', name: 'Tuxedo'},
  {id: 'peach', name: 'Peach'},
  {id: 'honey', name: 'Honey'},
  {id: 'mocha', name: 'Mocha'},
  {id: 'mint', name: 'Mint'},
  {id: 'midnight-blue', name: 'Midnight Blue'},
]

const SKIN_IDS = new Set(ONEKO_SKINS.map(s => s.id))

/** Where the engine saves the cat's nap spot. */
export const ONEKO_STORAGE_KEY = 'witchsky:oneko'

/** Hosted sound files, fetched only when the visitor enables sound. */
export const ONEKO_SOUND_BASE_PATH = 'https://oneko.dhrv.pw/cat-sounds'

/**
 * Options handed to the oneko engine (`createOneko` / instance `update`).
 * Mirrors the upstream `OnekoProps` subset we expose in settings.
 */
export interface OnekoEngineOptions {
  skin?: string
  spriteSrc?: string
  scale: number
  opacity: number
  hueRotate: number
  speed: number
  followCursor: boolean
  sleepEnabled: boolean
  freerunChance: number
  bubbleEnabled: boolean
  bubbleChance: number
  bubbleText?: string[]
  meow: boolean
  volume: number
  soundBasePath: string
  laserPointer: boolean
  seasonal: boolean
  pettable: boolean
  grabbable: boolean
  treats: boolean
  napWhileTyping: boolean
  followFocus: boolean
  perchOnHover: boolean
  timeOfDay: boolean
  affection: boolean
  storageKey: string
  persistPosition: boolean
}

function clamp(value: unknown, fallback: number, min: number, max: number) {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function bool(value: unknown, fallback: boolean) {
  return typeof value === 'boolean' ? value : fallback
}

/**
 * A custom sprite must be a hosted 256x128 sheet. `data:` URLs are rejected
 * here - they would bloat persisted storage - as are protocol-relative URLs
 * and anything with whitespace or control characters.
 */
function validSpriteSrc(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const src = value.trim()
  if (!src || src.length > 2048) return undefined
  if (/[\s\x00-\x1f\x7f]/.test(src)) return undefined
  if (src.startsWith('//')) return undefined
  if (
    src.startsWith('https://') ||
    src.startsWith('http://') ||
    src.startsWith('/')
  ) {
    return src
  }
  return undefined
}

/**
 * Custom thoughts: one per line, capped like the upstream studio (50
 * thoughts, 120 characters each) so a pasted essay cannot bloat storage or
 * render an endless bubble.
 */
export function parseBubbleText(value: unknown): string[] {
  if (typeof value !== 'string') return []
  return value
    .split(/\r?\n/)
    .map(line => line.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 50)
}

/**
 * Validate/clamp raw persisted prefs into engine options. Unknown skins fall
 * back to `classic`; a valid custom sprite overrides the coat entirely.
 */
export function resolveOnekoOptions(
  prefs: Partial<OnekoPrefs>,
): OnekoEngineOptions {
  const d = DEFAULT_ONEKO_PREFS
  const spriteSrc = validSpriteSrc(prefs.spriteSrc)
  const skin =
    typeof prefs.skin === 'string' && SKIN_IDS.has(prefs.skin)
      ? prefs.skin
      : d.skin
  const hue = clamp(prefs.hueRotate, d.hueRotate, 0, 360)
  const bubbles = parseBubbleText(prefs.bubbleText)

  return {
    // A custom sheet replaces the coat; omit the skin so stale coats never
    // flash through while the sheet loads.
    ...(spriteSrc ? {spriteSrc} : {skin}),
    scale: clamp(prefs.scale, d.scale, 0.5, 3),
    opacity: clamp(prefs.opacity, d.opacity, 0, 1),
    hueRotate: hue >= 360 ? 0 : hue,
    speed: clamp(prefs.speed, d.speed, 1, 30),
    followCursor: bool(prefs.followCursor, d.followCursor),
    sleepEnabled: bool(prefs.sleepEnabled, d.sleepEnabled),
    freerunChance: clamp(prefs.freerunChance, d.freerunChance, 0, 1),
    bubbleEnabled: bool(prefs.bubbleEnabled, d.bubbleEnabled),
    bubbleChance: clamp(prefs.bubbleChance, d.bubbleChance, 0, 1),
    ...(bubbles.length > 0 ? {bubbleText: bubbles} : {}),
    meow: bool(prefs.meow, d.meow),
    volume: clamp(prefs.volume, d.volume, 0, 1),
    soundBasePath: ONEKO_SOUND_BASE_PATH,
    laserPointer: bool(prefs.laserPointer, d.laserPointer),
    seasonal: bool(prefs.seasonal, d.seasonal),
    pettable: bool(prefs.pettable, d.pettable),
    grabbable: bool(prefs.grabbable, d.grabbable),
    treats: bool(prefs.treats, d.treats),
    napWhileTyping: bool(prefs.napWhileTyping, d.napWhileTyping),
    followFocus: bool(prefs.followFocus, d.followFocus),
    perchOnHover: bool(prefs.perchOnHover, d.perchOnHover),
    timeOfDay: bool(prefs.timeOfDay, d.timeOfDay),
    affection: bool(prefs.affection, d.affection),
    storageKey: ONEKO_STORAGE_KEY,
    persistPosition: true,
  }
}
