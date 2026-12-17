/*
 * The VNDS tile shim is plain browser script, so this test loads the vendored
 * jQuery and the shim the way the engine's shell page does.
 */
const JQUERY = '../../../public/static/iframe/vnds/jquery-3.3.1.min.js'
const SHIM = '../../../public/static/iframe/vnds/tile-shim.js'

type JQueryElement = {
  attr(name: string): string
  attr(name: string, value: string): JQueryElement
}

type JQueryRequest = {
  done(callback: (value: unknown) => void): JQueryRequest
  fail(callback: () => void): JQueryRequest
}

type JQuery = {
  (selector: string): JQueryElement
  get(url: string): JQueryRequest
}

function setJQuery($: JQuery) {
  ;(window as Window & {jQuery?: JQuery; $?: JQuery}).jQuery = $
  ;(window as Window & {jQuery?: JQuery; $?: JQuery}).$ = $
}

function install(payload: object): JQuery {
  const $ = require(JQUERY) as JQuery
  setJQuery($)
  window.name = JSON.stringify(payload)
  require(SHIM)
  return $
}

beforeEach(() => {
  jest.resetModules()
  window.name = ''
})

it('maps game paths to the blob URLs the tile page made', () => {
  jest.isolateModules(() => {
    const $ = install({
      tile: true,
      files: {'/vnds/game/bg/a.png': 'https://cdn.test/a.png'},
      gameList: [{dir: '/vnds/game'}],
    })
    const img = $('<img>').attr('src', '/vnds/game/bg/a.png')
    expect(img.attr('src')).toBe('https://cdn.test/a.png')
  })
})

it('answers the game list without a server', () => {
  jest.isolateModules(() => {
    const list = [{dir: '/vnds/game'}]
    const $ = install({tile: true, files: {}, gameList: list})
    let answer: unknown
    $.get('/vnds/games/games_list.json').done(data => {
      answer = data
    })
    expect(answer).toEqual(list)
  })
})

it('stubs a missing sound instead of failing', () => {
  jest.isolateModules(() => {
    const $ = install({tile: true, files: {}, gameList: []})
    let done = false
    let failed = false
    $.get('/vnds/game/sound/missing.mp3')
      .done(() => {
        done = true
      })
      .fail(() => {
        failed = true
      })
    expect(done).toBe(true)
    expect(failed).toBe(false)
    const audio = $('<audio>').attr('src', '/vnds/game/sound/missing.mp3')
    expect(audio.attr('src')).toMatch(/^data:audio\/wav;base64,/)
  })
})

it('does nothing outside a tile', () => {
  jest.isolateModules(() => {
    const $ = require(JQUERY) as JQuery
    setJQuery($)
    window.name = ''
    require(SHIM)
    const img = $('<img>').attr('src', '/vnds/game/bg/a.png')
    expect(img.attr('src')).toBe('/vnds/game/bg/a.png')
  })
})
