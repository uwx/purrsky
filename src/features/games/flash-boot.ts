type FetchTarget = {
  fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
}

/**
 * Runs before Ruffle in a Flash tile.
 *
 * A tile stores wasm gzipped when it is over the loader's limit, and a service
 * worker's response is not content-decoded, so the gzip is undone here and
 * handed on as a fresh wasm response.
 *
 * Written in plain ES5 on purpose: `FLASH_BOOT` is this function's source text,
 * so it has to stay self-contained (no helpers a compiler could introduce).
 */
export function installFlashBoot(target: FetchTarget): void {
  var original = target.fetch
  target.fetch = function (input, init) {
    var url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input && input.url
    if (!url || url.indexOf('/ruffle/') === -1 || url.slice(-5) !== '.wasm') {
      return original.call(this, input, init)
    }
    return original.call(this, input, init).then(function (res) {
      if (!res.ok) return res
      return res.arrayBuffer().then(function (buffer) {
        var bytes = new Uint8Array(buffer)
        var wasm =
          bytes[0] === 0x1f && bytes[1] === 0x8b
            ? new Response(
                new Blob([bytes])
                  .stream()
                  .pipeThrough(new DecompressionStream('gzip')),
              ).arrayBuffer()
            : Promise.resolve(buffer)
        return wasm.then(function (body) {
          return new Response(body, {
            headers: {'content-type': 'application/wasm'},
          })
        })
      })
    })
  }
}

/** The boot script as a tile resource. */
export const FLASH_BOOT = `(${installFlashBoot.toString()})(window)`
