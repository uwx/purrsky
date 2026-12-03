import {decrypt, encrypt, INCORRECT_PASSPHRASE} from './crypto/age'
import {compress, decompress} from './crypto/zlib'

/**
 * The text a paste's blob holds. atpaste's format: zlib over UTF-8, then age
 * over that when the paste is encrypted. The mime type the record carries is
 * what says which, so nothing is sniffed.
 */
export async function decodePaste({
  bytes,
  encrypted,
  passphrase,
}: {
  bytes: Uint8Array
  encrypted: boolean
  passphrase?: string
}): Promise<string> {
  if (encrypted) {
    if (!passphrase) throw new Error(INCORRECT_PASSPHRASE)
    return new TextDecoder().decode(decompress(await decrypt(bytes, passphrase)))
  }
  return new TextDecoder().decode(decompress(bytes))
}

/** The stored form of a paste, before it is uploaded. */
export async function encodePaste({
  text,
  encrypted,
  passphrase,
}: {
  text: string
  encrypted: boolean
  passphrase?: string
}): Promise<Uint8Array> {
  const compressed = compress(new TextEncoder().encode(text))
  if (!encrypted) return compressed
  if (!passphrase) throw new Error('A passphrase is required')
  return encrypt(compressed, passphrase)
}

/**
 * The language a file name suggests, from its extension: `notes.md` is
 * `markdown`, `main.rs` is `rust`. `text` when there is no extension or it is
 * not one of the editor's languages.
 */
export function languageForName(name: string): string {
  const dot = name.lastIndexOf('.')
  if (dot === -1) return 'text'
  const extension = name.slice(dot + 1).toLowerCase()
  if (!extension) return 'text'
  return LANGUAGE_BY_EXTENSION[extension] ?? 'text'
}

const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  md: 'markdown',
  markdown: 'markdown',
  js: 'js',
  mjs: 'js',
  cjs: 'js',
  jsx: 'js',
  ts: 'js',
  tsx: 'js',
  json: 'json',
  py: 'python',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  sql: 'sql',
  rs: 'rust',
  go: 'go',
  txt: 'text',
}
