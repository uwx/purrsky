import {Linking} from 'react-native'

/**
 * The passphrase a deep link carried in its fragment. Native receives the
 * whole URL, fragment included, from `Linking`; the first one is read once,
 * because a second open of the same link must not be answered from it.
 */
let initialUrl: Promise<string | null | undefined> | undefined

export async function readPassphraseFromHash(): Promise<string | undefined> {
  initialUrl ??= Linking.getInitialURL()
  const url = await initialUrl
  if (!url) return undefined
  return passphraseOf(url)
}

/**
 * No address bar to clear on native. The passphrase is held in memory by the
 * screen for as long as it is showing, and nothing is written to storage.
 */
export function clearPassphraseFromHash(): void {
  initialUrl = undefined
}

function passphraseOf(url: string): string | undefined {
  const index = url.indexOf('#')
  if (index === -1) return undefined
  const fragment = url.slice(index + 1)
  if (!fragment) return undefined
  try {
    return decodeURIComponent(fragment)
  } catch {
    return fragment
  }
}
