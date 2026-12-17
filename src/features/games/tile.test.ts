import {buildGameTile} from './tile'

// jsdom's Blob predates arrayBuffer(); the app only runs where it exists.
if (typeof Blob.prototype.arrayBuffer !== 'function') {
  Object.defineProperty(Blob.prototype, 'arrayBuffer', {
    value: function (this: Blob) {
      const {promise, resolve, reject} = Promise.withResolvers<ArrayBuffer>()
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as ArrayBuffer)
      reader.onerror = () => reject(reader.error)
      reader.readAsArrayBuffer(this)
      return promise
    },
  })
}

const RUFFLE_FILES = {
  version: '0.8.0',
  files: ['ruffle.js', 'ruffle_web_bg.wasm'],
}

type StubbedResponse = {
  ok: true
  status: number
  arrayBuffer: () => Promise<ArrayBuffer>
}

function respond(url: string): StubbedResponse {
  const path = new URL(url).pathname
  const body = path.endsWith('/ruffle/files.json')
    ? JSON.stringify(RUFFLE_FILES)
    : `bytes of ${path}`
  const bytes = new TextEncoder().encode(body)
  return {
    ok: true,
    status: 200,
    arrayBuffer: () => Promise.resolve(bytes.buffer),
  }
}

const originalFetch = globalThis.fetch

beforeEach(() => {
  globalThis.fetch = jest.fn((input: RequestInfo | URL) =>
    respond(
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url,
    ),
  ) as unknown as typeof fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

const text = (value: string) => new Blob([value])

it('packs the VNDS runtime, engine and game into one tile', async () => {
  const {manifest, resources} = await buildGameTile({
    kind: 'vnds',
    file: text('archive'),
    thumb: text('png'),
    title: 'Saya',
    alt: 'A horror visual novel',
    width: 256,
    height: 192,
  })

  expect(resources['/']).toBeDefined()
  expect(resources['/game.bin']).toBeDefined()
  expect(resources['/vnds/shell.html']).toBeDefined()
  expect(resources['/vnds/tile-shim.js']).toBeDefined()
  expect(resources['/screenshot.png'].headers?.['content-type']).toBe(
    'image/png',
  )
  expect(resources['/game.js'].headers?.['content-type']).toBe(
    'text/javascript; charset=utf-8',
  )
  expect(resources['/vnds/styles.css'].headers?.['content-type']).toBe(
    'text/css; charset=utf-8',
  )

  const shell = new TextDecoder().decode(resources['/'].bytes)
  expect(shell).toContain('/game.css')
  // No inline script: a tile policy may allow only 'self'.
  expect(shell).toContain('<script src="/config.js"></script>')
  expect(shell).not.toContain('window.__GAME_CONFIG__=')
  expect(shell).not.toContain('/ruffle/ruffle.js')

  const config = new TextDecoder().decode(resources['/config.js'].bytes)
  expect(config).toContain('"game":"/game.bin"')
  expect(config).toContain('"kind":"vnds"')

  expect(manifest.name).toBe('Saya')
  expect(manifest.screenshots).toEqual([{src: '/screenshot.png'}])
  expect(manifest.sizing).toEqual({width: 256, height: 192, fit: 'both'})
})

it('packs Ruffle from its file list for Flash', async () => {
  const {resources, manifest} = await buildGameTile({
    kind: 'flash',
    file: text('swf'),
    title: 'Old game',
    alt: '',
  })

  expect(resources['/game.css']).toBeDefined()
  expect(resources['/game.js']).toBeDefined()
  expect(resources['/ruffle/ruffle.js']).toBeDefined()
  expect(resources['/ruffle/ruffle_web_bg.wasm'].headers?.['content-type']).toBe(
    'application/wasm',
  )
  expect(resources['/game.swf'].headers?.['content-type']).toBe(
    'application/x-shockwave-flash',
  )
  const shell = new TextDecoder().decode(resources['/'].bytes)
  expect(shell).toContain('<script src="/boot.js"></script>')
  expect(shell).toContain('<script src="/ruffle/ruffle.js"></script>')
  expect(resources['/boot.js'].headers?.['content-type']).toBe(
    'text/javascript; charset=utf-8',
  )
  expect(manifest.sizing).toEqual({width: 640, height: 480, fit: 'both'})
})

it('packs the TIC-80 runtime and sizes the tile 16:9', async () => {
  const {resources, manifest} = await buildGameTile({
    kind: 'tic80',
    file: text('cart'),
    title: 'Cart',
    alt: '',
  })

  expect(resources['/tic80/tic80.wasm']).toBeDefined()
  expect(resources['/game.tic']).toBeDefined()
  expect(manifest.sizing).toEqual({width: 320, height: 180})
})

it('clamps manifest text to the lexicon caps', async () => {
  const {manifest} = await buildGameTile({
    kind: 'tic80',
    file: text('cart'),
    title: 'x'.repeat(200),
    alt: '',
  })
  expect(manifest.name).toHaveLength(100)
  expect(manifest.short_name).toHaveLength(100)
})
