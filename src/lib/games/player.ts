import {type GameKind} from './kind'

/**
 * What the player page needs of a game: the runtime to load and the size it
 * draws at.
 */
export type GamePlayerOptions = {
  kind: GameKind
  width?: number
  height?: number
  alt?: string
}

/**
 * The iframe URL that plays a game authored at `gameUrl`. The player reads the
 * blob location and kind off the query string; it cross-checks `kind` against
 * the record before loading a runtime.
 */
export function getGamePlayerUrl(
  host: string,
  gameUrl: string,
  game: GamePlayerOptions,
): string {
  const url = new URL('/static/iframe/game.html', host)
  url.searchParams.set('game', gameUrl)
  url.searchParams.set('kind', game.kind)
  if (game.width) url.searchParams.set('w', String(game.width))
  if (game.height) url.searchParams.set('h', String(game.height))
  if (game.alt) url.searchParams.set('alt', game.alt)
  return url.toString()
}

/**
 * The game's own resolution, which is also the embed's aspect ratio. Only VNDS
 * uses it as the iframe's intrinsic size; other kinds simply fill their frame.
 * TIC-80's window is 16:9 with the cart letterboxed inside it, so that is what
 * its posts record.
 */
export function getGameNativeSize(game: {
  width?: number
  height?: number
}): {width: number; height: number} {
  const {width, height} = game
  if (!width || !height || width <= 0 || height <= 0) {
    return {width: 256, height: 192}
  }
  return {width, height}
}

/** Player aspect ratio, falling back to the 4:3 every emulator here targets. */
export function getGameAspect(game: {width?: number; height?: number}): number {
  const {width, height} = getGameNativeSize(game)
  return width / height
}
