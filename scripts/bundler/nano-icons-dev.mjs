import {createRequire} from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const {resolveIconSets} = require('react-native-nano-icons/metro')
const {buildAllFonts, IconSetBuildError} = require('react-native-nano-icons/cli')

const FONT_ROUTE = '/__nanoicons/'
const REBUILD_DEBOUNCE_MS = 50
const ADDED_FILES_SETTLE_MS = 250

/**
 * Serve the current nano-icons fonts from the dev server and rebuild them when
 * their SVGs change. The icon font is baked into the native binary, so a dev
 * client built from an older commit can be missing glyphs that the current
 * glyphmaps point at.
 */
export function createNanoIconsDevService(projectRoot) {
  const logger = {
    start: message => console.log(message),
    update: message => console.log(message),
    succeed: message => console.log(message),
    fail: message => console.error(message),
    info: message => console.log(message),
    warn: message => console.warn(message),
    notify: message => console.log(message),
  }

  const iconSets = resolveIconSets(projectRoot)
  const fontsByFamily = new Map()
  const inputDirs = new Set()
  const filesByInputDir = new Map()
  const watchers = []
  let pending = Promise.resolve()
  let timer
  let settleMs = REBUILD_DEBOUNCE_MS
  let closed = false

  function updateFonts(fonts) {
    for (const font of fonts) {
      for (const [family, previous] of fontsByFamily) {
        if (previous.fontFamily === font.fontFamily) {
          fontsByFamily.delete(family)
        }
      }
      fontsByFamily.set(font.family, font)
    }
  }

  async function rebuildAll() {
    if (closed) return
    try {
      const fonts = await buildAllFonts(iconSets, projectRoot, {
        logger,
        keepOutputsOnFailure: true,
      })
      updateFonts(fonts)
    } catch (error) {
      if (error instanceof IconSetBuildError) {
        updateFonts(error.built)
        logger.fail(error.message)
        return
      }
      logger.fail(error instanceof Error ? error.message : String(error))
    }
  }

  function scheduleRebuild(added = false) {
    if (closed) return
    settleMs = added ? ADDED_FILES_SETTLE_MS : REBUILD_DEBOUNCE_MS
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      settleMs = REBUILD_DEBOUNCE_MS
      pending = pending.then(rebuildAll)
    }, settleMs)
  }

  for (const set of iconSets) {
    const inputDir = path.resolve(projectRoot, set.inputDir)
    if (inputDirs.has(inputDir)) continue
    inputDirs.add(inputDir)
    try {
      filesByInputDir.set(
        inputDir,
        new Set(
          fs
            .readdirSync(inputDir)
            .filter(name => name.toLowerCase().endsWith('.svg')),
        ),
      )
      const watcher = fs.watch(inputDir, (_eventType, filename) => {
        if (
          filename &&
          !String(filename).toLowerCase().endsWith('.svg')
        ) {
          return
        }
        let added = false
        try {
          const current = new Set(
            fs
              .readdirSync(inputDir)
              .filter(name => name.toLowerCase().endsWith('.svg')),
          )
          const previous = filesByInputDir.get(inputDir)
          for (const name of current) {
            if (!previous?.has(name)) {
              added = true
              break
            }
          }
          filesByInputDir.set(inputDir, current)
        } catch {
          // The directory may be mid-replace; the rebuild will report any real error.
        }
        scheduleRebuild(added)
      })
      watcher.on('error', error => {
        logger.warn(
          `nano-icons watcher for ${inputDir} failed: ${
            error instanceof Error ? error.message : String(error)
          }`,
        )
      })
      watchers.push(watcher)
    } catch (error) {
      logger.warn(
        `Unable to watch nano-icons input ${inputDir}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
    }
  }

  pending = pending.then(rebuildAll)

  return {
    handle(req, res) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return false
      const pathname = (req.url ?? '').split('?')[0]
      if (!pathname.startsWith(FONT_ROUTE) || !pathname.endsWith('.ttf')) {
        return false
      }
      const family = decodeURIComponent(
        pathname.slice(FONT_ROUTE.length, -'.ttf'.length),
      )
      void pending.then(() => {
        const font = fontsByFamily.get(family)
        if (!font || !fs.existsSync(font.ttfPath)) {
          res.statusCode = 404
          res.end()
          return
        }
        res.statusCode = 200
        res.setHeader('Content-Type', 'font/ttf')
        res.setHeader('Cache-Control', 'no-store')
        if (req.method === 'HEAD') {
          res.end()
          return
        }
        fs.createReadStream(font.ttfPath).pipe(res)
      })
      return true
    },
    close() {
      closed = true
      clearTimeout(timer)
      for (const watcher of watchers) watcher.close()
      watchers.length = 0
    },
  }
}
