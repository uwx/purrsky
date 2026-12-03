import {isInvalidHandle} from '#/lib/strings/handles'
import {UPLOAD_COLLECTION} from './constants'

/**
 * The path of a Drive item's page: `/<author>/drive/<rkey>`, with the paste's
 * language appended as `.md`-style suffix so a link carries how to render it.
 * The passphrase, when there is one, goes in the fragment (`#<passphrase>`),
 * which no server sees.
 *
 * The author is the handle when there is a good one, the DID otherwise,
 * mirroring `makeTileAppLink`.
 */
export function makeDriveLink(
  author: {did: string; handle?: string},
  rkey: string,
  opts: {language?: string; passphrase?: string} = {},
): string {
  const name =
    author.handle && !isInvalidHandle(author.handle)
      ? author.handle
      : author.did
  const suffix = opts.language ? `.${opts.language}` : ''
  const fragment = opts.passphrase
    ? `#${encodeURIComponent(opts.passphrase)}`
    : ''
  return `/${encodeURIComponent(name).replace(/%3A/gi, ':')}/drive/${encodeURIComponent(rkey)}${suffix}${fragment}`
}

export type DriveLink = {
  /** The author as the link named it: a handle or a DID. */
  name: string
  rkey: string
  /** The paste's language, from the `.md` suffix. */
  language?: string
  /** The passphrase, read from the fragment. */
  passphrase?: string
}

const RKEY_RE = /^[a-zA-Z0-9._:~-]{1,512}$/
const LANGUAGE_RE = /^[a-zA-Z0-9]{1,32}$/

/**
 * The Drive item a URL names, from our own `/<author>/drive/<rkey>` path. Any
 * host is accepted, so a link written against `witchsky.app` opens from a
 * native deep link too; the fragment is the passphrase and is opaque here.
 */
export function parseDriveLink(url: string): DriveLink | undefined {
  let urlp: URL
  try {
    urlp = new URL(url, 'https://witchsky.app')
  } catch {
    return undefined
  }
  if (urlp.protocol !== 'https:' && urlp.protocol !== 'http:') return undefined
  let parts: string[]
  try {
    parts = urlp.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return undefined
  }
  if (parts.length !== 3 || parts[1] !== 'drive') return undefined
  const name = parts[0]
  const [rkey, language] = parts[2].split('.', 2)
  if (!name || !rkey || !RKEY_RE.test(rkey)) return undefined
  if (language !== undefined && !LANGUAGE_RE.test(language)) return undefined
  let passphrase: string | undefined
  const fragment = urlp.hash.slice(1)
  if (fragment) {
    try {
      passphrase = decodeURIComponent(fragment)
    } catch {
      passphrase = fragment
    }
  }
  return {name, rkey, language, passphrase}
}

/** The at-URI a `DriveItem` route names, in the repo the record lives in. */
export function driveUriFromRoute(name: string, rkey: string): string {
  return `at://${name}/${UPLOAD_COLLECTION}/${rkey}`
}
