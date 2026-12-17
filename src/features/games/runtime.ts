import {type GameKind} from '#/lib/games/kind'

/** Where the app serves the iframe runtimes these tiles are built from. */
const RUNTIME_BASE = '/static/iframe/'

/** The tile path a game's own file is published at. */
export const GAME_RESOURCE_PATH: Record<GameKind, string> = {
  flash: '/game.swf',
  vnds: '/game.bin',
  tic80: '/game.tic',
}

/** What the VNDS engine loads from its own directory. */
const VNDS_ENGINE_FILES = [
  'boot.js',
  'functions.js',
  'jquery-3.3.1.min.js',
  'jquery.smoke.effect.js',
  'styles.css',
  'tile-shim.js',
  'vnds.class.js',
  'shell.html',
]

/** The shell document every kind loads, whatever plays the game. */
const SHELL_FILES = ['game.css', 'game.js']

const VNDS_RUNTIME_FILES = [
  'game-vnds.js',
  'game-vnds-archive.js',
  ...VNDS_ENGINE_FILES.map(path => `vnds/${path}`),
]

const TIC80_RUNTIME_FILES = [
  'game-tic80.js',
  'tic80/index.html',
  'tic80/boot.js',
  'tic80/tic80.js',
  'tic80/tic80.wasm',
]

type RuffleFiles = {version: string; files: string[]}

/** Reads a file the app serves for the iframe players. */
export async function readRuntimeFile(path: string): Promise<Uint8Array> {
  const res = await fetch(`${window.location.origin}${RUNTIME_BASE}${path}`)
  if (!res.ok) {
    throw new Error(`Could not read the game runtime (${path}: ${res.status})`)
  }
  return new Uint8Array(await res.arrayBuffer())
}

/**
 * The files of a runtime that go into a game's tile. Ruffle's are listed in
 * its `files.json`, so upgrading it changes data, not this code.
 */
export async function runtimeFiles(kind: GameKind): Promise<string[]> {
  switch (kind) {
    case 'flash': {
      const ruffle = JSON.parse(
        new TextDecoder().decode(await readRuntimeFile('ruffle/files.json')),
      ) as RuffleFiles
      return [...SHELL_FILES, ...ruffle.files.map(path => `ruffle/${path}`)]
    }
    case 'vnds':
      return [...SHELL_FILES, ...VNDS_RUNTIME_FILES]
    case 'tic80':
      return [...SHELL_FILES, ...TIC80_RUNTIME_FILES]
  }
}

/**
 * Gzips bytes with the browser's compressor. A tile resource cannot be sent
 * with `content-encoding` - the browser does not decode it on a response a
 * service worker made - so the tile's player decompresses this itself.
 */
export async function gzipBytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === 'undefined') {
    throw new Error(
      'This browser cannot compress a game to publish it. Please update it.',
    )
  }
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream('gzip'))
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const {done, value} = await reader.read()
    if (done) break
    chunks.push(value)
    length += value.length
  }
  const out = new Uint8Array(length)
  let at = 0
  for (const chunk of chunks) {
    out.set(chunk, at)
    at += chunk.length
  }
  return out
}

/** The content type a tile resource is served with, from its path. */
export function contentType(path: string): string {
  const lower = path.toLowerCase()
  if (lower.endsWith('.html')) return 'text/html; charset=utf-8'
  if (lower.endsWith('.js')) return 'text/javascript; charset=utf-8'
  if (lower.endsWith('.css')) return 'text/css; charset=utf-8'
  if (lower.endsWith('.wasm')) return 'application/wasm'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.swf')) return 'application/x-shockwave-flash'
  return 'application/octet-stream'
}
