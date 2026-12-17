import {gzipBytes} from './runtime'

// CompressionStream is a browser/Node global; skip where it is absent.
const maybeIt = typeof CompressionStream === 'undefined' ? it.skip : it

maybeIt('gzips bytes so a tile can store an oversized wasm', async () => {
  const input = new TextEncoder().encode('hello '.repeat(2000))
  const gzipped = await gzipBytes(input)

  expect(gzipped[0]).toBe(0x1f)
  expect(gzipped[1]).toBe(0x8b)
  expect(gzipped.length).toBeLessThan(input.length)

  const back = new Uint8Array(
    await new Response(
      new Blob([gzipped as BlobPart])
        .stream()
        .pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer(),
  )
  expect(back).toEqual(input)
})
