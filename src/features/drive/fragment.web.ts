/**
 * The passphrase a link carried in its fragment, on the web. The browser never
 * sends a fragment to a server, and it is removed from the address bar once it
 * has been read so it does not linger in history or a screenshot.
 */
export function readPassphraseFromHash(): Promise<string | undefined> {
  const fragment = window.location.hash.slice(1)
  if (!fragment) return Promise.resolve(undefined)
  try {
    return Promise.resolve(decodeURIComponent(fragment))
  } catch {
    return Promise.resolve(fragment)
  }
}

/** Rewrites the address bar without the fragment, leaving the rest of the URL. */
export function clearPassphraseFromHash(): void {
  if (!window.location.hash) return
  const url = `${window.location.pathname}${window.location.search}`
  window.history.replaceState(window.history.state, '', url)
}
