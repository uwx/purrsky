import {type Decoration} from './model'

type Bounds = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

export function rowPosition(row: Bounds, clientX: number, clientY: number) {
  const percent = (distance: number, size: number) =>
    Math.max(0, Math.min(100, Math.round((100 * distance) / size)))
  return {
    x: percent(clientX - row.left, row.width),
    y: percent(clientY - row.top, row.height),
  }
}

export function placeNearText(
  row: Bounds,
  text: Bounds,
  stickers: Decoration['stickers'],
) {
  // Match the stamp width in .ce-stamp. Keep automatic placements inside the row.
  const radius = Math.min(64, Math.max(32, row.width * 0.1)) / 2
  const gap = radius + 4
  const left = text.left,
    right = left + text.width
  const top = text.top,
    bottom = top + text.height
  const midX = (left + right) / 2,
    midY = (top + bottom) / 2
  const slots = [
    [right + gap, midY],
    [left - gap, midY],
    [right, bottom + gap],
    [left, bottom + gap],
    [midX, bottom + gap],
    [right + gap, top],
    [left - gap, bottom],
    [midX, top - gap],
    [left, top - gap],
    [right, top - gap],
    [right + gap, bottom + gap],
    [left - gap, bottom + gap],
  ]
  const start = Math.floor(Math.random() * slots.length)
  let best = {x: 50, y: 50},
    bestClearance = -1
  for (let i = 0; i < slots.length; i++) {
    const [x, y] = slots[(start + i) % slots.length]
    const candidate = rowPosition(
      row,
      Math.max(row.left + radius, Math.min(row.left + row.width - radius, x)),
      Math.max(row.top + radius, Math.min(row.top + row.height - radius, y)),
    )
    const clearance = Math.min(
      ...stickers.map(s =>
        Math.hypot(
          ((s.x - candidate.x) * row.width) / 100,
          ((s.y - candidate.y) * row.height) / 100,
        ),
      ),
    )
    if (clearance >= radius * 2) return candidate
    if (clearance > bestClearance) {
      best = candidate
      bestClearance = clearance
    }
  }
  return best
}
