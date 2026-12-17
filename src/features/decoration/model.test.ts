import {
  collection,
  darkInk,
  empty,
  parseTags,
  readDecoration,
  snapshot,
} from './model'

test('a solid background and a patterned preset are distinct', () => {
  for (const color of ['#32264f', 'nebula']) {
    const design = {...empty, background: color}
    expect(readDecoration({[collection]: design})).toEqual(design)
  }
  expect(darkInk('#000000')).toBe(false)
  expect(darkInk('#ffffff')).toBe(true)
})
test('untrusted post metadata cannot supply a URL, arbitrary CSS or unbounded stickers', () => {
  for (const bad of [
    {background: 'url(x)'},
    {stickers: [{id: 'https://x', x: 1, y: 1}]},
    {stickers: [{id: 'spark', x: 101, y: 1}]},
    {version: 2},
  ]) {
    expect(readDecoration({[collection]: {...empty, ...bad}})).toBeUndefined()
  }
})
test('post text stays plain, ranges refer to the marked occurrence, and unrecognized tags remain literal', () => {
  const source = 'cat 🪐 <wiggle>cat</wiggle> <3 <b>hi</b>'
  const {text} = parseTags(source)
  expect(text).toBe('cat 🪐 cat <3 <b>hi</b>')
  expect(snapshot({...empty, tags: true}, source, text)?.ranges).toEqual([
    {start: 7, end: 10, effect: 'wiggle'},
  ])
  expect(snapshot(empty, source, text)).toBeUndefined()
})
