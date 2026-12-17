import {getGameAspect, getGameNativeSize, getGamePlayerUrl} from './player'

it('builds the player URL with what it has', () => {
  const url = new URL(
    getGamePlayerUrl('https://example.test', 'https://example.test/game', {
      kind: 'vnds',
      width: 256,
      height: 192,
      alt: 'A novel',
    }),
  )
  expect(url.pathname).toBe('/static/iframe/game.html')
  expect(url.searchParams.get('kind')).toBe('vnds')
  expect(url.searchParams.get('w')).toBe('256')
  expect(url.searchParams.get('h')).toBe('192')
  expect(url.searchParams.get('alt')).toBe('A novel')
})

it('leaves out what the game does not have', () => {
  const url = new URL(
    getGamePlayerUrl('https://example.test', 'https://example.test/game', {
      kind: 'tic80',
    }),
  )
  expect(url.searchParams.has('w')).toBe(false)
  expect(url.searchParams.has('alt')).toBe(false)
})

it('falls back to 4:3 without a size', () => {
  expect(getGameNativeSize({})).toEqual({width: 256, height: 192})
  expect(getGameAspect({width: 320, height: 180})).toBeCloseTo(16 / 9)
})
