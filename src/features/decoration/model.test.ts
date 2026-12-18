import {
  collection,
  darkInk,
  type Decoration,
  effects,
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
test.each([
  {textColor: '#ccffaa'},
  {iconColor: '#eeeeff'},
  {borderColor: '#ff0000'},
  {gradientPreset: 'sunset'},
  {gradient: {from: '#111111', to: '#225566', angle: 45}},
])('independent style fields survive publishing and reading', fields => {
  const design = {...empty, ...fields} as Decoration
  expect(readDecoration({[collection]: snapshot(design, '', '')})).toEqual(
    design,
  )
})
test('legacy sticker motion is discarded when reading posts and publishing drafts', () => {
  const sticker = {id: 'discobones', x: 22, y: 68} as const
  const legacy = {...empty, stickers: [{...sticker, motion: 'tilt'}]}
  const expected = {...empty, stickers: [sticker]}
  expect(readDecoration({[collection]: legacy})).toEqual(expected)
  expect(snapshot(legacy, '', '')).toEqual(expected)
})
test('untrusted post metadata cannot supply a URL, arbitrary CSS or unbounded stickers', () => {
  for (const bad of [
    {background: 'url(x)'},
    {gradient: {from: '#eeeeee', to: 'url(x)', angle: 90}},
    {gradient: {from: '#eeeeee', to: '#ffffff', angle: 361}},
    {textColor: 'inherit'},
    {iconColor: 'url(x)'},
    {borderColor: 'blue'},
    {gradientPreset: 'other'},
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
test.each(effects)(
  'publishes %s as a range beside plain Unicode text',
  effect => {
    const source = `🌙 <${effect}>hi\nthere</${effect}>!`
    const text = '🌙 hi\nthere!'
    const design = snapshot({...empty, tags: true}, source, text)
    expect(parseTags(source).text).toBe(text)
    expect(readDecoration({[collection]: design})?.ranges).toEqual([
      {start: 3, end: 11, effect},
    ])
  },
)
test('nested effects use the innermost style and incomplete tags remain visible', () => {
  expect(parseTags('<wave>a<blink>b</blink>c</wave> <rainbow>')).toEqual({
    text: 'abc <rainbow>',
    ranges: [
      {start: 0, end: 1, effect: 'wave'},
      {start: 1, end: 2, effect: 'blink'},
      {start: 2, end: 3, effect: 'wave'},
    ],
  })
  expect(parseTags('<wave>x</wave>'.repeat(101)).ranges).toHaveLength(100)
})
test('an effect survives trimming at the edges of the published post', () => {
  expect(
    snapshot({...empty, tags: true}, '<wave>\nhello  </wave>', 'hello')?.ranges,
  ).toEqual([{effect: 'wave', start: 0, end: 5}])
})
