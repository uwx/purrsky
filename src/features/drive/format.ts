import {type I18n} from '@lingui/core'

import {niceDate} from '#/lib/strings/time'
import {type DriveItem, isPasteMimeType} from './types'

/** A byte count as a compact, human-sized string: `1.2 MB`. */
export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * The date and time a record was written, in the reader's locale and time
 * system. Empty when the record carries no usable date, since a record written
 * outside atproto's `datetime` format should not render "Invalid Date".
 */
export function formatDriveDate(i18n: I18n, value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return niceDate(i18n, date, 'medium', 'short')
}

/** The kind of item, and its size for a file. */
export function describeItem(
  item: DriveItem,
  l: (strings: TemplateStringsArray) => string,
): string {
  if (isPasteMimeType(item.mimeType)) {
    return item.encrypted ? l`Encrypted paste` : l`Paste`
  }
  return `${item.mimeType} · ${formatBytes(item.size)}`
}
