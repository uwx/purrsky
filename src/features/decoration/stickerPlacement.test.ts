import {placeNearText, rowPosition} from './stickerPlacement'
import {type Decoration} from './model'

test('a tall embed does not move new stamps away from the text', () => {
  const text = {left: 170, top: 139, width: 95, height: 23}
  const row = {left: 100, top: 100, width: 580, height: 900}
  const stamps: Decoration['stickers'] = []
  for (let i = 0; i < 6; i++) {
    const pos = placeNearText(row, text, stamps)
    const x = row.left + (pos.x / 100) * row.width
    const y = row.top + (pos.y / 100) * row.height
    expect(x).toBeGreaterThanOrEqual(text.left - 38)
    expect(x).toBeLessThanOrEqual(text.left + text.width + 38)
    expect(y).toBeGreaterThanOrEqual(text.top - 38)
    expect(y).toBeLessThanOrEqual(text.top + text.height + 38)
    expect(stamps.some(s => s.x === pos.x && s.y === pos.y)).toBe(false)
    stamps.push({id: 'orbit', ...pos})
  }
})

test('a deliberate drop uses the whole row even below the text', () => {
  const scrolledRow = {left: 12, top: -155, width: 400, height: 800}
  expect(rowPosition(scrolledRow, 112, 445)).toEqual({x: 25, y: 75})
})
