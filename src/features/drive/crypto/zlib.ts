import {deflate, inflate} from 'pako'

/** Compresses with zlib, atpaste's container: `fflate.zlib` writes the same format. */
export function compress(data: Uint8Array): Uint8Array {
  return deflate(data, {level: 9})
}

/** Inflates a zlib stream. Throws on anything that is not one. */
export function decompress(data: Uint8Array): Uint8Array {
  return inflate(data)
}

/**
 * Whether the bytes start like a zlib stream (RFC 1950: low nibble of the
 * first byte is 8 for deflate, and `(CMF << 8 | FLG) % 31 === 0`). A hint
 * only: the record's `file.mimeType` is what decides how a paste is decoded.
 */
export function isZlib(data: Uint8Array): boolean {
  if (data.length < 2) return false
  const cmf = data[0]
  const flg = data[1]
  return (cmf & 0x0f) === 8 && ((cmf << 8) | flg) % 31 === 0
}
