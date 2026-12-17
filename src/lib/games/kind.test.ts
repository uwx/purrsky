import {
  createGameDescription,
  getGameKindFromFilename,
  getGameMimeType,
  getUploadedGameSize,
  stripGameExtension,
} from './kind'

it.each([
  ['game.swf', 'flash'],
  ['game.zip', 'vnds'],
  ['game.tar.gz', 'vnds'],
  ['game.tgz', 'vnds'],
  ['game.tic', 'tic80'],
  ['game.jar', undefined],
  ['game.p8.png', undefined],
  ['game.txt', undefined],
])('reads the kind of %s as %s', (name, kind) => {
  expect(getGameKindFromFilename(name)).toBe(kind)
})

it('names the MIME type of each kind', () => {
  expect(getGameMimeType('flash')).toBe('application/x-shockwave-flash')
  expect(getGameMimeType('vnds')).toBe('application/gzip')
  expect(getGameMimeType('tic80')).toBe('application/octet-stream')
})

it('strips the extension, .tar.gz as one', () => {
  expect(stripGameExtension('saya-1.0.tar.gz')).toBe('saya-1.0')
  expect(stripGameExtension('game.swf')).toBe('game')
})

it('describes a game for the card', () => {
  expect(createGameDescription('vnds', '  A horror visual novel  ')).toBe(
    'VNDS visual novel game · A horror visual novel',
  )
  expect(createGameDescription('flash', '')).toBe('Flash game')
})

it('knows TIC-80 is 16:9 before it runs', () => {
  expect(getUploadedGameSize('tic80')).toEqual({width: 320, height: 180})
  expect(getUploadedGameSize('flash')).toBe(undefined)
})
