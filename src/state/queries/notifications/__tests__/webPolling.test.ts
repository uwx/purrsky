import {EventEmitter} from 'node:events'

import {startWebNotificationPolling} from '../webPolling'

function eventTarget() {
  const events = new EventEmitter()
  return {
    addEventListener: events.on.bind(events),
    removeEventListener: events.off.bind(events),
    dispatch: events.emit.bind(events),
  }
}

const documentStub = Object.assign(eventTarget(), {
  visibilityState: 'visible',
})
const windowStub = eventTarget()
const navigatorStub = {onLine: true}

const browserGlobals = {
  document: documentStub,
  window: windowStub,
  navigator: navigatorStub,
}
const originalGlobals = new Map<string, PropertyDescriptor | undefined>()
let stop: (() => void) | undefined

beforeEach(() => {
  jest.useFakeTimers()
  documentStub.visibilityState = 'visible'
  navigatorStub.onLine = true
  for (const [name, value] of Object.entries(browserGlobals)) {
    originalGlobals.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, {configurable: true, value})
  }
})

afterEach(() => {
  stop?.()
  stop = undefined
  for (const [name, descriptor] of originalGlobals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor)
    else Reflect.deleteProperty(globalThis, name)
  }
  jest.useRealTimers()
})

it('polls every ten seconds while visible, and checks as soon as the tab returns', async () => {
  const check = jest.fn(async () => {})
  stop = startWebNotificationPolling(check)
  expect(check).toHaveBeenCalledTimes(1)
  await jest.advanceTimersByTimeAsync(10_000)
  expect(check).toHaveBeenCalledTimes(2)

  documentStub.visibilityState = 'hidden'
  documentStub.dispatch('visibilitychange')
  await jest.advanceTimersByTimeAsync(60_000)
  expect(check).toHaveBeenCalledTimes(2)

  documentStub.visibilityState = 'visible'
  documentStub.dispatch('visibilitychange')
  windowStub.dispatch('focus')
  expect(check).toHaveBeenCalledTimes(3)
  await jest.advanceTimersByTimeAsync(2_000)
  expect(check).toHaveBeenCalledTimes(3)
})

it('waits to reconnect and catches up on window focus between polls', async () => {
  navigatorStub.onLine = false
  const check = jest.fn(async () => {})
  stop = startWebNotificationPolling(check)
  expect(check).not.toHaveBeenCalled()

  navigatorStub.onLine = true
  windowStub.dispatch('online')
  expect(check).toHaveBeenCalledTimes(1)
  await jest.advanceTimersByTimeAsync(5_000)
  windowStub.dispatch('focus')
  expect(check).toHaveBeenCalledTimes(2)
  await jest.advanceTimersByTimeAsync(5_000)
  expect(check).toHaveBeenCalledTimes(2)
})

it('backs off after a failed check, even during focus events', async () => {
  const check = jest.fn(async () => {}).mockRejectedValueOnce(new Error('429'))
  stop = startWebNotificationPolling(check)
  await jest.advanceTimersByTimeAsync(5_000)
  windowStub.dispatch('focus')
  await jest.advanceTimersByTimeAsync(14_999)
  expect(check).toHaveBeenCalledTimes(1)
  await jest.advanceTimersByTimeAsync(1)
  expect(check).toHaveBeenCalledTimes(2)
  await jest.advanceTimersByTimeAsync(10_000)
  expect(check).toHaveBeenCalledTimes(3)
})

it('keeps one check in flight and aborts it when the session ends', async () => {
  let done!: () => void
  const check = jest.fn(
    (_signal: AbortSignal) => new Promise<void>(resolve => (done = resolve)),
  )
  stop = startWebNotificationPolling(check)
  await jest.advanceTimersByTimeAsync(15_000)
  windowStub.dispatch('focus')
  expect(check).toHaveBeenCalledTimes(1)

  stop()
  expect(check.mock.calls[0][0].aborted).toBe(true)
  done()
  windowStub.dispatch('focus')
  await jest.advanceTimersByTimeAsync(60_000)
  expect(check).toHaveBeenCalledTimes(1)
})
