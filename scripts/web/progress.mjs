const CLEAR_LINE = '\r\x1b[2K'
const BAR_WIDTH = 20
const SPINNER_WIDTH = 7
const REFRESH_MS = 100

function formatCount(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function formatDuration(elapsedMs) {
  if (elapsedMs < 60_000) {
    return `${(elapsedMs / 1000).toFixed(1)}s`
  }
  const minutes = Math.floor(elapsedMs / 60_000)
  const seconds = Math.floor((elapsedMs % 60_000) / 1000)
  return `${minutes}m ${seconds}s`
}

function buildBar(fraction, frame) {
  const cells = Array(BAR_WIDTH).fill('-')
  if (fraction == null) {
    const maxStart = BAR_WIDTH - SPINNER_WIDTH
    const cycle = maxStart * 2
    const position = frame % cycle
    const start = position <= maxStart ? position : cycle - position
    for (let index = start; index < start + SPINNER_WIDTH; index++) {
      cells[index] = '#'
    }
  } else {
    const filled = Math.round(Math.max(0, Math.min(1, fraction)) * BAR_WIDTH)
    for (let index = 0; index < filled; index++) {
      cells[index] = '#'
    }
  }
  return cells.join('')
}

/**
 * Renders a single-line, TTY-only build progress bar on stderr. Non-TTY runs
 * skip rendering so redirected logs and CI output stay unchanged.
 */
export function createProgressReporter({
  stream = process.stderr,
  now = Date.now,
} = {}) {
  const isTTY = Boolean(stream.isTTY)
  let active = false
  let timer = null
  let rendered = false
  let startedAt = 0
  let frame = 0
  let title = 'Bundling web'
  let phase = 'transforming'
  let fraction = null
  let modules = 0

  function clearLine() {
    if (!isTTY || !rendered) return
    stream.write(CLEAR_LINE)
    rendered = false
  }

  function lineText() {
    const elapsed = formatDuration(Math.max(0, now() - startedAt))
    const bar = buildBar(fraction, frame)
    const moduleText = modules > 0 ? ` · ${formatCount(modules)} modules` : ''
    return `${title}  [${bar}] ${phase}${moduleText} · ${elapsed}`
  }

  function render() {
    if (!active || !isTTY) return
    stream.write(`${CLEAR_LINE}${lineText()}`)
    rendered = true
  }

  function stopTimer() {
    if (timer != null) {
      clearInterval(timer)
      timer = null
    }
  }

  function start({rebuild = false} = {}) {
    stopTimer()
    active = true
    startedAt = now()
    frame = 0
    title = rebuild ? 'Rebundling web' : 'Bundling web'
    phase = 'transforming'
    fraction = null
    modules = 0
    if (isTTY) {
      render()
      timer = setInterval(() => {
        frame++
        render()
      }, REFRESH_MS)
      timer.unref?.()
    }
  }

  function setModules(count) {
    modules = count
  }

  function setPhase(nextPhase, nextFraction = null) {
    phase = nextPhase
    fraction = nextFraction
    if (active) render()
  }

  function finish() {
    stopTimer()
    active = false
    clearLine()
  }

  function clear() {
    clearLine()
  }

  function redraw() {
    if (active) render()
  }

  return {start, setModules, setPhase, finish, clear, redraw}
}
