import {File, Paths} from 'expo-file-system'
import * as Sharing from 'expo-sharing'

/**
 * The bytes of a picked file. Native reads through the `File` (which is itself
 * a `Blob`), so nothing is copied into JS-heap strings.
 */
export async function readFileBytes(uri: string): Promise<Uint8Array> {
  const buffer = await new File(uri).arrayBuffer()
  return new Uint8Array(buffer)
}

/**
 * Hands bytes to the platform's own save/share flow. Native writes them to the
 * cache first, because `expo-sharing` needs a file URL.
 */
export async function downloadBytes(
  name: string,
  bytes: Uint8Array,
  mimeType: string,
): Promise<void> {
  const file = new File(Paths.cache, name)
  if (file.exists) file.delete()
  file.create()
  await file.write(bytes)
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device')
  }
  await Sharing.shareAsync(file.uri, {mimeType, dialogTitle: name})
}
