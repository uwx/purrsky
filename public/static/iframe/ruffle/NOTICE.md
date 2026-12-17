# Ruffle web player

The files in this directory are the unmodified self-hosted web build of
[Ruffle](https://ruffle.rs) `0.8.0`, from the npm package
[`@ruffle-rs/ruffle@0.8.0`](https://www.npmjs.com/package/@ruffle-rs/ruffle):

- `ruffle.js` - the player
- `ruffle_web_bg.QDRSAAAZ.wasm` - the runtime for browsers with reference types
- `ruffle_web-wasm_mvp_bg.UMWKJ7EM.wasm` - the fallback for older ones
- `files.json` - the list of files above, so an upgrade changes data, not code

MIT OR Apache-2.0, Copyright (c) Ruffle contributors. The two licenses are
copied here (`LICENSE_MIT`, `LICENSE_APACHE`).

SHA-256:

```
3abfdeee9373e3ad654973d31cbb255d75dfdcbf44124d5d9882f026d99bc8b7  ruffle.js
ab23c8d226603425f4f4b620aa035c64df46dba9e8149e7e33ef54e0a25547cb  ruffle_web_bg.QDRSAAAZ.wasm
070f9859d2ebe421388cc437ccf950fe98c344850ba91faf340730a00e14df44  ruffle_web-wasm_mvp_bg.UMWKJ7EM.wasm
```

Updating: fetch the newer npm tarball, replace these files, update
`files.json` and this notice (version and hashes). `game.js` loads
`ruffle.js` from here, and Ruffle finds its wasm beside its own script.
