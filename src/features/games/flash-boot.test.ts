import {installFlashBoot} from './flash-boot'
import {gzipBytes} from './runtime'

it('decompresses the wasm Ruffle asks for, even as a URL object', async () => {
  const wasm = new TextEncoder().encode('\0asm')
  const gzipped = await gzipBytes(wasm)

  const original = jest.fn((_input: RequestInfo | URL) =>
    Promise.resolve(new Response(new Blob([gzipped as BlobPart]))),
  )
  const fakeWindow = {
    fetch: original as (input: RequestInfo | URL) => Promise<Response>,
  }
  installFlashBoot(fakeWindow)

  // Ruffle passes a URL instance, not a string.
  const res = await fakeWindow.fetch(
    new URL('https://example.test/ruffle/ruffle_web_bg.wasm'),
  )
  expect(new Uint8Array(await res.arrayBuffer())).toEqual(wasm)
})

it('leaves other requests alone', async () => {
  const original = jest.fn((_input: RequestInfo | URL) =>
    Promise.resolve(new Response('ok')),
  )
  const fakeWindow = {
    fetch: original as (input: RequestInfo | URL) => Promise<Response>,
  }
  installFlashBoot(fakeWindow)

  const res = await fakeWindow.fetch('/game.swf')
  expect(await res.text()).toBe('ok')
})
