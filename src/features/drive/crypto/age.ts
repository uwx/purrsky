import {getRandomValues} from 'expo-crypto'
import {chacha20poly1305} from '@noble/ciphers/chacha.js'
import {hkdf} from '@noble/hashes/hkdf.js'
import {hmac} from '@noble/hashes/hmac.js'
import {scrypt} from '@noble/hashes/scrypt.js'
import {sha256} from '@noble/hashes/sha2.js'

/**
 * The age v1 passphrase format (https://age-encryption.org/v1), as atpaste
 * writes it: one `scrypt` stanza wrapping a random file key, then a STREAM
 * payload. Written directly on `@noble/*` because `age-encryption` needs
 * `TransformStream`, which React Native does not provide.
 *
 * Interoperability is the point of this file: atpaste must read what is
 * written here, and the reverse. Every constant below is fixed by the format,
 * not chosen.
 */

const VERSION_LINE = 'age-encryption.org/v1'
const SCRYPT_LABEL = 'age-encryption.org/v1/scrypt'
/** age's default work factor, the one `age-encryption` writes. */
const SCRYPT_LOG_N = 18
const CHUNK_SIZE = 64 * 1024
const TAG_SIZE = 16

/** The error a wrong passphrase gives, so the viewer can show one message. */
export const INCORRECT_PASSPHRASE = 'Incorrect passphrase'

/**
 * Thrown when the input is not an age file at all, as opposed to an age file
 * whose passphrase is wrong: the caller reports the two differently.
 */
export class NotAgeFileError extends Error {
  constructor(message = 'Not an age file') {
    super(message)
    this.name = 'NotAgeFileError'
  }
}

/**
 * A shareable passphrase: 16 random bytes in base58btc, 22 characters. Short
 * enough to travel in a URL fragment, and at `age`'s own recommended strength
 * for a symmetric passphrase.
 */
export function generatePassphrase(): string {
  const bytes = getRandomValues(new Uint8Array(16))
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  let n = 0n
  for (const byte of bytes) n = (n << 8n) | BigInt(byte)
  let out = ''
  while (n > 0n) {
    out = alphabet[Number(n % 58n)] + out
    n /= 58n
  }
  for (const byte of bytes) {
    if (byte !== 0) break
    out = alphabet[0] + out
  }
  return out
}

const B64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** Unpadded standard base64, age's encoding for header parts. */
function base64Encode(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : undefined
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : undefined
    out += B64_ALPHABET[b0 >> 2]
    out += B64_ALPHABET[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)]
    if (b1 !== undefined) {
      out += B64_ALPHABET[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)]
    }
    if (b2 !== undefined) out += B64_ALPHABET[b2 & 0x3f]
  }
  return out
}

function base64Decode(text: string): Uint8Array {
  const out: number[] = []
  let buffer = 0
  let bits = 0
  for (const char of text) {
    const value = B64_ALPHABET.indexOf(char)
    if (value < 0) throw new NotAgeFileError('Invalid base64 in age header')
    buffer = (buffer << 6) | value
    bits += 6
    if (bits >= 8) {
      bits -= 8
      out.push((buffer >> bits) & 0xff)
    }
  }
  return new Uint8Array(out)
}

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

const HEADER_LABEL = textEncoder.encode('header')
const PAYLOAD_LABEL = textEncoder.encode('payload')

/** The key a passphrase derives, from the stanza's salt. */
function scryptKey(passphrase: string, salt: Uint8Array, logN: number) {
  const labelAndSalt = new Uint8Array(SCRYPT_LABEL.length + salt.length)
  labelAndSalt.set(textEncoder.encode(SCRYPT_LABEL))
  labelAndSalt.set(salt, SCRYPT_LABEL.length)
  return scrypt(passphrase, labelAndSalt, {N: 2 ** logN, r: 8, p: 1, dkLen: 32})
}

/**
 * The header up to and including the `---` line, the bytes the MAC covers.
 * Stanza bodies are base64 in lines of 48 characters, with a trailing empty
 * line when the body divides evenly.
 */
function encodeHeaderNoMAC(salt: Uint8Array, body: Uint8Array): Uint8Array {
  const lines = [
    `${VERSION_LINE}\n`,
    `-> scrypt ${base64Encode(salt)} ${SCRYPT_LOG_N}\n`,
  ]
  for (let i = 0; i < body.length; i += 48) {
    lines.push(`${base64Encode(body.subarray(i, i + 48))}\n`)
  }
  if (body.length % 48 === 0) lines.push('\n')
  lines.push('---')
  return textEncoder.encode(lines.join(''))
}

/**
 * The STREAM nonce for chunk `counter`; the last chunk additionally sets byte
 * 11, age's end marker.
 */
function streamNonce(counter: number, last: boolean): Uint8Array {
  const nonce = new Uint8Array(12)
  let value = counter
  for (let i = 10; i >= 0 && value > 0; i--) {
    nonce[i] = value & 0xff
    value = Math.floor(value / 256)
  }
  if (last) nonce[11] = 1
  return nonce
}

/**
 * Seals the payload: every full 64 KiB chunk under its counter, then the
 * remainder (empty input included) as the flagged final chunk. A final chunk is
 * written even when the input divides evenly, and it is then empty.
 */
function encryptPayload(streamKey: Uint8Array, plaintext: Uint8Array) {
  const chunks: Uint8Array[] = []
  let counter = 0
  let offset = 0
  while (plaintext.length - offset > CHUNK_SIZE) {
    const chunk = plaintext.subarray(offset, offset + CHUNK_SIZE)
    chunks.push(chacha20poly1305(streamKey, streamNonce(counter, false)).encrypt(chunk))
    counter++
    offset += CHUNK_SIZE
  }
  const rest = plaintext.subarray(offset)
  chunks.push(
    chacha20poly1305(streamKey, streamNonce(counter, true)).encrypt(rest),
  )
  return chunks
}

function decryptPayload(streamKey: Uint8Array, ciphertext: Uint8Array) {
  const chunks: Uint8Array[] = []
  const chunkSize = CHUNK_SIZE + TAG_SIZE
  let counter = 0
  let offset = 0
  if (ciphertext.length === 0) throw new NotAgeFileError('Empty age payload')
  while (offset < ciphertext.length) {
    const end = Math.min(offset + chunkSize, ciphertext.length)
    const isLast = end === ciphertext.length
    let plaintext: Uint8Array
    try {
      plaintext = chacha20poly1305(
        streamKey,
        streamNonce(counter, isLast),
      ).decrypt(ciphertext.subarray(offset, end))
    } catch {
      throw new NotAgeFileError('Corrupt age payload')
    }
    if (!isLast && plaintext.length === 0) {
      throw new NotAgeFileError('Empty age chunk')
    }
    chunks.push(plaintext)
    counter++
    offset = end
  }
  return chunks
}

function concat(parts: Uint8Array[]): Uint8Array {
  let length = 0
  for (const part of parts) length += part.length
  const out = new Uint8Array(length)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

/**
 * Encrypts bytes under a passphrase, in the age v1 format.
 *
 * Async although the work is synchronous, for two reasons: `scrypt` at the
 * format's work factor blocks the thread, so callers are already written to
 * await one and a worker can replace it later; and a failure must surface as a
 * rejection, which a plain function throwing before any await would not.
 */
// oxlint-disable-next-line typescript/require-await -- async so failures reject
export async function encrypt(
  data: Uint8Array,
  passphrase: string,
): Promise<Uint8Array> {
  const fileKey = getRandomValues(new Uint8Array(16))
  const salt = getRandomValues(new Uint8Array(16))
  const stanzaBody = chacha20poly1305(
    scryptKey(passphrase, salt, SCRYPT_LOG_N),
    new Uint8Array(12),
  ).encrypt(fileKey)
  const headerNoMAC = encodeHeaderNoMAC(salt, stanzaBody)

  const mac = hmac(
    sha256,
    hkdf(sha256, fileKey, undefined, HEADER_LABEL, 32),
    headerNoMAC,
  )
  const header = concat([
    headerNoMAC,
    textEncoder.encode(` ${base64Encode(mac)}\n`),
  ])

  const nonce = getRandomValues(new Uint8Array(16))
  const streamKey = hkdf(sha256, fileKey, nonce, PAYLOAD_LABEL, 32)
  return concat([header, nonce, ...encryptPayload(streamKey, data)])
}

type ParsedHeader = {
  salt: Uint8Array
  logN: number
  stanzaBody: Uint8Array
  headerNoMAC: Uint8Array
  mac: Uint8Array
  payload: Uint8Array
}

/**
 * Splits an age file into its header parts and payload. The header is ASCII
 * lines ending with the MAC line, so it is scanned as text up to that
 * newline; everything after is the payload.
 */
function parseHeader(data: Uint8Array): ParsedHeader {
  const prefixLength = VERSION_LINE.length + 1
  if (data.length < prefixLength) throw new NotAgeFileError()
  if (textDecoder.decode(data.subarray(0, VERSION_LINE.length)) !== VERSION_LINE) {
    throw new NotAgeFileError()
  }
  const bodyLines: string[] = []
  let cursor = prefixLength
  for (;;) {
    const newline = data.indexOf(0x0a, cursor)
    if (newline < 0) throw new NotAgeFileError('Truncated age header')
    const line = textDecoder.decode(data.subarray(cursor, newline))
    const lineStart = cursor
    cursor = newline + 1
    if (line.startsWith('---')) {
      const macText = line.slice(3).trim()
      if (!macText) throw new NotAgeFileError('Missing age header MAC')
      const saltLine = bodyLines[0]
      const stanzaLines = bodyLines.slice(1)
      if (!saltLine) throw new NotAgeFileError('Missing age stanza')
      const parts = saltLine.split(' ')
      if (parts.length !== 4 || parts[0] !== '->' || parts[1] !== 'scrypt') {
        throw new NotAgeFileError('Unsupported age recipient')
      }
      const salt = base64Decode(parts[2])
      if (salt.length !== 16) throw new NotAgeFileError('Invalid age salt')
      const logN = Number(parts[3])
      if (!Number.isInteger(logN) || logN < 1 || logN > 20) {
        throw new NotAgeFileError('Invalid age work factor')
      }
      const stanzaBody = base64Decode(stanzaLines.join(''))
      if (stanzaBody.length !== 32) {
        throw new NotAgeFileError('Invalid age stanza')
      }
      return {
        salt,
        logN,
        stanzaBody,
        headerNoMAC: data.subarray(0, lineStart + 3),
        mac: base64Decode(macText),
        payload: data.subarray(cursor),
      }
    }
    bodyLines.push(line)
  }
}

/**
 * Decrypts an age v1 file. A wrong passphrase gives `Error('Incorrect
 * passphrase')`; a file that is not age at all gives `NotAgeFileError`.
 */
// oxlint-disable-next-line typescript/require-await -- see `encrypt`.
export async function decrypt(
  data: Uint8Array,
  passphrase: string,
): Promise<Uint8Array> {
  const {salt, logN, stanzaBody, headerNoMAC, mac, payload} = parseHeader(data)
  let fileKey: Uint8Array | null = null
  try {
    fileKey = chacha20poly1305(
      scryptKey(passphrase, salt, logN),
      new Uint8Array(12),
    ).decrypt(stanzaBody)
  } catch {
    fileKey = null
  }
  if (!fileKey) throw new Error(INCORRECT_PASSPHRASE)

  const expected = hmac(
    sha256,
    hkdf(sha256, fileKey, undefined, HEADER_LABEL, 32),
    headerNoMAC,
  )
  let diff = expected.length ^ mac.length
  for (let i = 0; i < expected.length && i < mac.length; i++) {
    diff |= expected[i] ^ mac[i]
  }
  if (diff !== 0) throw new Error(INCORRECT_PASSPHRASE)

  if (payload.length < 16) throw new NotAgeFileError('Truncated age payload')
  const nonce = payload.subarray(0, 16)
  const streamKey = hkdf(sha256, fileKey, nonce, PAYLOAD_LABEL, 32)
  return concat(decryptPayload(streamKey, payload.subarray(16)))
}
