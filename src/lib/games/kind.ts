/**
 * The game runtimes the app can attach to a post. Java applets are not here:
 * their runtime (CheerpJ) is loaded from Leaning Tech's CDN and cannot run
 * inside a DASL tile, which has no network.
 */
export type GameKind = 'flash' | 'vnds' | 'tic80'

/** The PDS default blob limit, which is the ceiling for every upload here. */
export const GAME_MAX_SIZE = 10 * 1000 * 1000

export const GAME_KIND_LABEL: Record<GameKind, string> = {
  flash: 'Flash',
  vnds: 'VNDS visual novel',
  tic80: 'TIC-80',
}

/**
 * The size to record for a newly uploaded game, where known up front. TIC-80
 * draws into a 16:9 window whatever the cart is; the others are measured from
 * the file once it loads.
 */
export function getUploadedGameSize(kind: GameKind) {
  return kind === 'tic80' ? {width: 320, height: 180} : undefined
}

/**
 * One-line card description. Clients that can't play the file render this
 * instead, so it names the runtime they would need.
 */
export function createGameDescription(kind: GameKind, alt: string): string {
  const label = `${GAME_KIND_LABEL[kind]} game`
  return alt.trim() ? `${label} · ${alt.trim()}` : label
}

/** The MIME type to upload a file of this kind with. */
export function getGameMimeType(kind: GameKind): string {
  switch (kind) {
    case 'flash':
      return 'application/x-shockwave-flash'
    case 'vnds':
      return 'application/gzip'
    case 'tic80':
      return 'application/octet-stream'
  }
}

/** Filename without its extension, treating `.tar.gz` and `.tgz` as one. */
export function stripGameExtension(name: string): string {
  return name.replace(/\.(tar\.gz|tgz|zip|swf|jar|tic|png)$/i, '')
}

/**
 * Kind implied by a filename. Browsers report inconsistent MIME types for these
 * formats, especially `.swf`, so the extension is the only reliable signal.
 *
 * A `.p8.png` is a PNG cart image and is deliberately not accepted: PICO-8's
 * player is proprietary, so there is nothing here that could run it. A `.jar`
 * is not accepted either: there is no Java runtime a tile could run.
 */
export function getGameKindFromFilename(name: string): GameKind | undefined {
  const lower = name.toLowerCase()
  if (lower.endsWith('.swf')) return 'flash'
  // `.tgz` is the short form of `.tar.gz`; `.zip` is the other VNDS archive shape.
  if (lower.endsWith('.tar.gz') || lower.endsWith('.tgz') || lower.endsWith('.zip'))
    return 'vnds'
  if (lower.endsWith('.tic')) return 'tic80'
  return undefined
}
