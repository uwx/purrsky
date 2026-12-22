import {useSyncExternalStore} from 'react'

import * as persisted from '#/state/persisted'

/**
 * Witchsky-specific visual tweaks to notifications and feeds. Each is a
 * separate toggle so users can opt out of any change they don't like while
 * keeping the rest. All default to on, matching the current UI.
 */
function subscribe(key: keyof persisted.Schema) {
  return (notify: () => void) => persisted.onUpdate(key, notify)
}

function read(key: keyof persisted.Schema) {
  return () => persisted.get(key) !== false
}

const subscribeNotificationRowRedesign = subscribe('notificationRowRedesign')
const readNotificationRowRedesign = read('notificationRowRedesign')
export function useNotificationRowRedesign() {
  return useSyncExternalStore(
    subscribeNotificationRowRedesign,
    readNotificationRowRedesign,
    readNotificationRowRedesign,
  )
}
export function setNotificationRowRedesign(value: boolean) {
  void persisted.write('notificationRowRedesign', value)
}

const subscribeNotificationTimestampsUnderAvatars = subscribe(
  'notificationTimestampsUnderAvatars',
)
const readNotificationTimestampsUnderAvatars = read(
  'notificationTimestampsUnderAvatars',
)
export function useNotificationTimestampsUnderAvatars() {
  return useSyncExternalStore(
    subscribeNotificationTimestampsUnderAvatars,
    readNotificationTimestampsUnderAvatars,
    readNotificationTimestampsUnderAvatars,
  )
}
export function setNotificationTimestampsUnderAvatars(value: boolean) {
  void persisted.write('notificationTimestampsUnderAvatars', value)
}

const subscribeNotificationLargeAvatars = subscribe('notificationLargeAvatars')
const readNotificationLargeAvatars = read('notificationLargeAvatars')
export function useNotificationLargeAvatars() {
  return useSyncExternalStore(
    subscribeNotificationLargeAvatars,
    readNotificationLargeAvatars,
    readNotificationLargeAvatars,
  )
}
export function setNotificationLargeAvatars(value: boolean) {
  void persisted.write('notificationLargeAvatars', value)
}

const subscribeNotificationQuietRepeatedAuthors = subscribe(
  'notificationQuietRepeatedAuthors',
)
const readNotificationQuietRepeatedAuthors = read(
  'notificationQuietRepeatedAuthors',
)
export function useNotificationQuietRepeatedAuthors() {
  return useSyncExternalStore(
    subscribeNotificationQuietRepeatedAuthors,
    readNotificationQuietRepeatedAuthors,
    readNotificationQuietRepeatedAuthors,
  )
}
export function setNotificationQuietRepeatedAuthors(value: boolean) {
  void persisted.write('notificationQuietRepeatedAuthors', value)
}

const subscribeQuietRepeatedAccountLabels = subscribe(
  'quietRepeatedAccountLabels',
)
const readQuietRepeatedAccountLabels = read('quietRepeatedAccountLabels')
export function useQuietRepeatedAccountLabels() {
  return useSyncExternalStore(
    subscribeQuietRepeatedAccountLabels,
    readQuietRepeatedAccountLabels,
    readQuietRepeatedAccountLabels,
  )
}
export function setQuietRepeatedAccountLabels(value: boolean) {
  void persisted.write('quietRepeatedAccountLabels', value)
}

const subscribeThreadPostNumbersUnderAvatars = subscribe(
  'threadPostNumbersUnderAvatars',
)
const readThreadPostNumbersUnderAvatars = read(
  'threadPostNumbersUnderAvatars',
)
export function useThreadPostNumbersUnderAvatars() {
  return useSyncExternalStore(
    subscribeThreadPostNumbersUnderAvatars,
    readThreadPostNumbersUnderAvatars,
    readThreadPostNumbersUnderAvatars,
  )
}
export function setThreadPostNumbersUnderAvatars(value: boolean) {
  void persisted.write('threadPostNumbersUnderAvatars', value)
}

const subscribeConjoinViewFullThreadLines = subscribe(
  'conjoinViewFullThreadLines',
)
const readConjoinViewFullThreadLines = read('conjoinViewFullThreadLines')
export function useConjoinViewFullThreadLines() {
  return useSyncExternalStore(
    subscribeConjoinViewFullThreadLines,
    readConjoinViewFullThreadLines,
    readConjoinViewFullThreadLines,
  )
}
export function setConjoinViewFullThreadLines(value: boolean) {
  void persisted.write('conjoinViewFullThreadLines', value)
}
