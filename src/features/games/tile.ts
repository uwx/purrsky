import {graphemeSegments} from 'unicode-segmenter/grapheme'

import {
  createGameDescription,
  type GameKind,
  getGameMimeType,
} from '#/lib/games/kind'
import {TILE_RESOURCE_MAX_BYTES, type TileInput} from '#/features/tiles/publish'
import {FLASH_BOOT} from './flash-boot'
import {
  contentType,
  GAME_RESOURCE_PATH,
  gzipBytes,
  readRuntimeFile,
  runtimeFiles,
} from './runtime'

export type GameTileInput = {
  kind: GameKind
  file: Blob
  /** A still of the game, for the card and the tile's screenshot. */
  thumb?: Blob
  title: string
  alt: string
  width?: number
  height?: number
}

/**
 * The tile a game is published as: the game's own file, the runtime that plays
 * it, and a shell document that starts it, all as resources of one tile.
 *
 * A tile has no network, so nothing may be left out: every script, style and
 * wasm the runtime loads has to be in the manifest.
 */
export async function buildGameTile(
  input: GameTileInput,
): Promise<TileInput> {
  const {kind, file, thumb, title, alt, width, height} = input
  const resources: TileInput['resources'] = {}

  const runtime = await runtimeFiles(kind)
  await Promise.all(
    runtime.map(async path => {
      const bytes = await readRuntimeFile(path)
      /*
       * Ruffle's and TIC-80's wasm are over the loader's per-resource limit.
       * Store them gzipped; their players sniff and decompress them.
       */
      resources[`/${path}`] = {
        bytes:
          path.endsWith('.wasm') && bytes.length > TILE_RESOURCE_MAX_BYTES
            ? await gzipBytes(bytes)
            : bytes,
        headers: {'content-type': contentType(path)},
      }
    }),
  )

  const gamePath = GAME_RESOURCE_PATH[kind]
  resources[gamePath] = {
    bytes: new Uint8Array(await file.arrayBuffer()),
    headers: {'content-type': getGameMimeType(kind)},
  }

  if (thumb) {
    resources['/screenshot.png'] = {
      bytes: new Uint8Array(await thumb.arrayBuffer()),
      headers: {'content-type': 'image/png'},
    }
  }

  /*
   * No inline script: a tile policy in force may allow only 'self', and an
   * inline one is then silently dropped (which is how a gzipped wasm reached
   * Ruffle undecoded).
   */
  resources['/config.js'] = {
    bytes: encode(
      `window.__GAME_CONFIG__=${JSON.stringify({
        game: gamePath,
        kind,
        width,
        height,
        alt,
      }).replace(/</g, '\\u003c')}`,
    ),
    headers: {'content-type': 'text/javascript; charset=utf-8'},
  }
  if (kind === 'flash') {
    resources['/boot.js'] = {
      bytes: encode(FLASH_BOOT),
      headers: {'content-type': 'text/javascript; charset=utf-8'},
    }
  }
  resources['/'] = {
    bytes: shell(kind),
    headers: {'content-type': 'text/html; charset=utf-8'},
  }

  return {
    manifest: {
      name: clampGraphemes(title, 100),
      short_name: clampGraphemes(title, 100),
      description: clampGraphemes(createGameDescription(kind, alt), 300),
      background_color: '#000000',
      theme_color: '#000000',
      screenshots: thumb ? [{src: '/screenshot.png'}] : undefined,
      sizing:
        kind === 'tic80'
          ? {width: 320, height: 180}
          : {
              width: width ?? (kind === 'vnds' ? 256 : 640),
              height: height ?? (kind === 'vnds' ? 192 : 480),
              fit: 'both' as const,
            },
    },
    resources,
  }
}

/** The root document: a player shell for this one game. */
function shell(kind: GameKind): Uint8Array {
  const ruffle =
    kind === 'flash'
      ? '<script src="/boot.js"></script>\n<script src="/ruffle/ruffle.js"></script>\n'
      : ''
  return encode(`<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<link rel="stylesheet" href="/game.css">
<div id="root" role="application"></div>
<script src="/config.js"></script>
${ruffle}<script src="/game.js"></script>
`)
}

function encode(value: string): Uint8Array {
  return new TextEncoder().encode(value)
}

/** The first `max` graphemes of a string, for the manifest's length caps. */
function clampGraphemes(value: string, max: number): string {
  let out = ''
  let count = 0
  for (const {segment} of graphemeSegments(value)) {
    if (count === max) break
    out += segment
    count++
  }
  return out
}
