import {i18n} from '@lingui/core'

import {formatBytes, formatDriveDate} from './format'

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1024, '1.0 KB'],
    [1536, '1.5 KB'],
    [1024 * 1024, '1.0 MB'],
    [5 * 1024 * 1024, '5.0 MB'],
  ])('%i bytes is %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected)
  })
})

describe('formatDriveDate', () => {
  it('formats a datetime in the active locale', () => {
    i18n.load('en', {})
    i18n.activate('en')
    const formatted = formatDriveDate(i18n, '2026-01-02T03:04:05.000Z')
    expect(formatted).toContain('2026')
    expect(formatted).not.toBe('Invalid Date')
  })

  /*
   * A record written outside atproto's datetime format reaches this as
   * arbitrary text; it should render nothing rather than "Invalid Date".
   */
  it('renders nothing for an unparseable date', () => {
    i18n.load('en', {})
    i18n.activate('en')
    expect(formatDriveDate(i18n, '')).toBe('')
    expect(formatDriveDate(i18n, 'not a date')).toBe('')
  })

  it('renders nothing for a missing date', () => {
    i18n.load('en', {})
    i18n.activate('en')
    // Records with no createdAt fall back to '' in parseUploadRecord.
    expect(formatDriveDate(i18n, '')).toBe('')
  })
})
