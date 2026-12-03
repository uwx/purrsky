import {File} from 'expo-file-system'

import {type PickedFile} from './types'

export {type PickedFile} from './types'

/** Opens the system file picker; undefined when the user cancels. */
export async function pickFile(): Promise<PickedFile | undefined> {
  const result = await File.pickFileAsync()
  if (result.canceled) return undefined
  const file = result.result
  return {
    uri: file.uri,
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size ?? 0,
  }
}
