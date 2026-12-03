/**
 * The bytes of a picked file, on the web: a blob URL is fetched and read.
 * `File.objectURL` is what the picker hands back there, so `fetch` is the only
 * way to it that does not depend on a DOM `File` reference surviving.
 */
export async function readFileBytes(uri: string): Promise<Uint8Array> {
  const response = await fetch(uri)
  if (!response.ok) {
    throw new Error(`Could not read the file (${response.status})`)
  }
  return new Uint8Array(await response.arrayBuffer())
}

/**
 * Saves bytes as a download, on the web: an anchor click on an object URL,
 * revoked once the browser has been handed the download.
 */
export function downloadBytes(
  name: string,
  bytes: Uint8Array,
  mimeType: string,
): Promise<void> {
  const blob = new Blob([new Uint8Array(bytes)], {type: mimeType})
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
  return Promise.resolve()
}
