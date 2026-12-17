/*
 * Maps a VNDS game's files to blob URLs inside a DASL tile.
 *
 * Loaded by shell.html right after jQuery and before the engine. In a tile the
 * game's files are inside an archive, not at the engine's paths, and a tile
 * cannot install a second service worker to serve them (a service worker script
 * is never fetched through another service worker). Instead the parent tile
 * page unpacks the archive, makes a blob URL per file and passes the map in
 * `window.name`; this shim rewrites the paths the engine hands to jQuery.
 *
 * Outside a tile `window.name` carries no map and this does nothing, so the
 * legacy player keeps using its service worker.
 */
;(function () {
  var payload
  try {
    payload = JSON.parse(window.name || '{}')
  } catch (e) {
    payload = {}
  }
  if (!payload.tile || !window.jQuery) return

  var files = payload.files || {}
  var gameList = payload.gameList

  var GAME_DIR = '/vnds/game/'
  var AUDIO = /\.(mp3|ogg|oga|wav|aac|m4a|flac)$/i
  var IMAGE = /\.(png|jpe?g|gif|bmp|webp|avif)$/i
  /* A 1-sample silent WAV, and a 1x1 transparent PNG. */
  var SILENT_WAV =
    'data:audio/wav;base64,UklGRiUAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQEAAACA'
  var BLANK_PNG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

  /*
   * Stubs, not 404s. A soundless game issues thousands of audio requests, and
   * every miss raises a modal the player has to dismiss. The legacy page's
   * service worker does the same.
   */
  function stub(path) {
    if (path.indexOf(GAME_DIR) !== 0) return null
    if (AUDIO.test(path)) return SILENT_WAV
    if (IMAGE.test(path)) return BLANK_PNG
    return null
  }

  function pathOf(url) {
    try {
      return new URL(url, window.location.href).pathname
    } catch (e) {
      return null
    }
  }

  function map(url) {
    if (typeof url !== 'string') return url
    var path = pathOf(url)
    if (!path) return url
    return files[path] || stub(path) || url
  }

  function mapCss(value) {
    if (typeof value !== 'string') return value
    return value.replace(/url\((['"]?)([^'")]+)\1\)/g, function (_match, quote, url) {
      return 'url(' + quote + map(url) + quote + ')'
    })
  }

  var $ = window.jQuery

  var attr = $.fn.attr
  $.fn.attr = function (name, value) {
    if (typeof name === 'string' && value !== undefined) {
      if (name === 'src' || name === 'href') {
        return attr.call(this, name, map(value))
      }
    } else if (name && typeof name === 'object') {
      var copy = {}
      for (var key in name) {
        copy[key] =
          key === 'src' || key === 'href' ? map(name[key]) : name[key]
      }
      return attr.call(this, copy)
    }
    return attr.apply(this, arguments)
  }

  var css = $.fn.css
  $.fn.css = function (name, value) {
    if (typeof name === 'string' && value !== undefined) {
      return css.call(this, name, mapCss(value))
    }
    if (name && typeof name === 'object') {
      var copy = {}
      for (var key in name) copy[key] = mapCss(name[key])
      return css.call(this, copy)
    }
    return css.apply(this, arguments)
  }

  /*
   * The engine asks for the game list and probes PHP/Lua before it starts;
   * there is no server here, so answer those from what the tile already knows.
   */
  function answer(path) {
    if (
      path === '/vnds/games/games_list.json' ||
      path === '/vnds/games_list.json'
    ) {
      return {data: gameList}
    }
    if (path === '/vnds/php/check_php.php' || path === '/vnds/lua/check_lua.lua') {
      return {data: '0'}
    }
    if (/^\/vnds\/php\/.*\.php$/.test(path)) {
      return {data: ''}
    }
    return null
  }

  var get = $.get
  $.get = function (url) {
    if (typeof url === 'string') {
      var path = pathOf(url)
      var virtual = path && answer(path)
      var stubUrl = !virtual && path && stub(path)
      if (virtual || stubUrl) {
        var deferred = $.Deferred()
        deferred.resolve(virtual ? virtual.data : '')
        return deferred.promise()
      }
      arguments[0] = map(url)
    }
    return get.apply(this, arguments)
  }
})()
