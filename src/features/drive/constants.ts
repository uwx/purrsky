/** The space type the Drive's private items live in (`lexicons/racing/puppykitty/drive.json`). */
export const DRIVE_SPACE_TYPE = 'racing.puppykitty.drive'

/** The atfile record that points at an uploaded blob. */
export const UPLOAD_COLLECTION = 'blue.zio.atfile.upload'

/**
 * What an age-encrypted file's blob is labelled: the atpaste convention, so a
 * file uploaded here opens in atpaste and the reverse.
 */
export const AGE_MIME_TYPE = 'application/vnd.age'

/** What a compressed paste's blob is labelled. */
export const ZLIB_MIME_TYPE = 'application/zlib'

/**
 * The `finger.id` written on our uploads. The Drive list shows only records
 * carrying it (plus atpaste's), so a client that shares the account's repo
 * does not spill into the list.
 */
export const DRIVE_FINGER_ID = 'racing.puppykitty.drive'

/**
 * The collections the space type declares, which is what a bare
 * `space:racing.puppykitty.drive` grant covers. Kept in step with
 * `lexicons/racing/puppykitty/drive.json`.
 */
export const DRIVE_SPACE_COLLECTIONS = [
  UPLOAD_COLLECTION,
  'blue.zio.atfile.lock',
] as const

/** atpaste's own finger id: its pastes are shown too. */
export const ATPASTE_FINGER_ID = 'io.github.atpaste.paste'

/** The languages the paste editor offers, in menu order. */
export const PASTE_LANGUAGES = [
  'text',
  'markdown',
  'js',
  'json',
  'python',
  'shell',
  'sql',
  'rust',
  'go',
] as const

export type PasteLanguage = (typeof PASTE_LANGUAGES)[number]
