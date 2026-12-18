const POLL_INTERVAL_MS = 10_000
const MIN_CHECK_GAP_MS = 2_000
const MAX_RETRY_DELAY_MS = 60_000

/** Checks a visible tab, and catches up when the browser becomes usable again. */
export function startWebNotificationPolling(
  check: (signal: AbortSignal) => Promise<void>,
) {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let checking = false
  let lastStartedAt = -Infinity
  let retryAt = 0
  let retryDelay = POLL_INTERVAL_MS

  const canCheck = () =>
    !controller.signal.aborted &&
    document.visibilityState === 'visible' &&
    navigator.onLine

  async function poll() {
    clearTimeout(timer)
    if (!canCheck() || checking) return

    const nextAllowedCheck = Math.max(lastStartedAt + MIN_CHECK_GAP_MS, retryAt)
    if (nextAllowedCheck > Date.now()) {
      timer = setTimeout(() => void poll(), nextAllowedCheck - Date.now())
      return
    }

    checking = true
    lastStartedAt = Date.now()
    try {
      await check(controller.signal)
      retryAt = 0
      retryDelay = POLL_INTERVAL_MS
    } catch {
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY_MS)
      retryAt = Date.now() + retryDelay
    } finally {
      checking = false
      if (canCheck()) {
        timer = setTimeout(
          () => void poll(),
          Math.max(POLL_INTERVAL_MS, retryAt - Date.now()),
        )
      }
    }
  }

  const onEvent = () => void poll()
  document.addEventListener('visibilitychange', onEvent)
  window.addEventListener('focus', onEvent)
  window.addEventListener('online', onEvent)
  window.addEventListener('offline', onEvent)
  void poll()

  return () => {
    controller.abort()
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onEvent)
    window.removeEventListener('focus', onEvent)
    window.removeEventListener('online', onEvent)
    window.removeEventListener('offline', onEvent)
  }
}
