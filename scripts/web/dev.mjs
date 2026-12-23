import fs from 'node:fs'
import fsp from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import {parseArgs} from 'node:util'
import {fileURLToPath} from 'node:url'

import {watch} from 'rolldown'

import {loadWebEnv} from './env.mjs'
import {createProgressPlugin} from './plugins/progress.mjs'
import {createProgressReporter} from './progress.mjs'
import {createWebConfig} from './rolldown.config.mjs'

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
)
const publicDir = path.join(projectRoot, 'public')
const faviconPath = path.join(projectRoot, 'assets/favicon.png')

const {values} = parseArgs({
  options: {
    port: {type: 'string', default: '8081'},
    host: {type: 'string', default: 'localhost'},
  },
})
const port = Number(values.port)
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error(`Invalid port: ${values.port}`)
}
const host = values.host

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
}

function mimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream'
}

function isInside(parent, child) {
  const relative = path.relative(parent, child)
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

async function sendFile(req, res, filePath) {
  let stat
  try {
    stat = await fsp.stat(filePath)
  } catch {
    res.statusCode = 404
    res.end('Not found')
    return
  }
  if (!stat.isFile()) {
    res.statusCode = 404
    res.end('Not found')
    return
  }
  res.statusCode = 200
  res.setHeader('Content-Type', mimeType(filePath))
  res.setHeader('Content-Length', stat.size)
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  fs.createReadStream(filePath)
    .on('error', () => {
      if (!res.headersSent) res.statusCode = 500
      res.end()
    })
    .pipe(res)
}

const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'witchsky-web-'))
loadWebEnv(projectRoot, 'development')
const progress = createProgressReporter()
const config = await createWebConfig({
  mode: 'development',
  projectRoot,
  outputDir: tempDir,
})
config.plugins.push(createProgressPlugin(progress))
const onLog = config.onLog
config.onLog = (level, log, defaultHandler) => {
  progress.clear()
  try {
    onLog(level, log, defaultHandler)
  } finally {
    progress.redraw()
  }
}

const sseClients = new Set()
let server
let building = false
let firstBuild = true
let shuttingDown = false

function broadcastReload() {
  for (const response of sseClients) {
    response.write('data: reload\n\n')
  }
}

function handleRequest(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.setHeader('Allow', 'GET, HEAD')
    res.end('Method not allowed')
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
  } catch {
    res.statusCode = 400
    res.end('Bad request')
    return
  }

  if (pathname === '/__rolldown/dev-events') {
    res.statusCode = 200
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders()
    res.write(': connected\n\n')
    sseClients.add(res)
    req.on('close', () => {
      sseClients.delete(res)
    })
    return
  }

  if (pathname === '/favicon.ico') {
    void sendFile(req, res, faviconPath)
    return
  }

  if (pathname.startsWith('/static/_expo/') || pathname.startsWith('/static/assets/')) {
    const relative = pathname.slice('/static/'.length)
    const target = path.resolve(tempDir, relative)
    if (!isInside(tempDir, target)) {
      res.statusCode = 404
      res.end('Not found')
      return
    }
    void sendFile(req, res, target)
    return
  }

  if (pathname !== '/' && pathname !== '/index.html') {
    const target = path.resolve(publicDir, `.${pathname}`)
    if (
      isInside(publicDir, target) &&
      target !== path.join(publicDir, 'index.html')
    ) {
      if (fs.existsSync(target) && fs.statSync(target).isFile()) {
        void sendFile(req, res, target)
        return
      }
      if (path.extname(pathname)) {
        res.statusCode = 404
        res.end('Not found')
        return
      }
    }
  }

  const excludedPrefixes = [
    '/static/',
    '/pwa/',
    '/developers/',
    '/lexicons/',
    '/ceesky-stickers/',
  ]
  const acceptsHtml = String(req.headers.accept ?? '').includes('text/html')
  if (
    pathname !== '/index.html' &&
    !excludedPrefixes.some(prefix => pathname.startsWith(prefix)) &&
    !path.extname(pathname) &&
    acceptsHtml
  ) {
    const indexFile = path.join(tempDir, 'index.html')
    let html
    try {
      html = fs.readFileSync(indexFile, 'utf8')
    } catch {
      res.statusCode = 503
      res.end('Build not ready')
      return
    }
    html = html.replace(
      '</body>',
      `    <script>new EventSource('/__rolldown/dev-events').onmessage=e=>{if(e.data==='reload')location.reload()}</script>\n  </body>`,
    )
    res.statusCode = 200
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Length', Buffer.byteLength(html))
    res.end(req.method === 'HEAD' ? undefined : html)
    return
  }

  res.statusCode = 404
  res.end('Not found')
}

function startServer() {
  if (server) return
  server = http.createServer(handleRequest)
  const bindHost = host === 'localhost' ? '127.0.0.1' : host
  server.listen(port, bindHost, () => {
    const address = server.address()
    const displayPort =
      typeof address === 'object' && address ? address.port : port
    console.log(`Web dev server listening at http://${host}:${displayPort}`)
  })
}

const watcher = watch(config)

watcher.on('event', async event => {
  if (event.code === 'BUNDLE_START') {
    building = true
    progress.start({rebuild: !firstBuild})
  } else if (event.code === 'BUNDLE_END') {
    building = false
    progress.finish()
    try {
      await event.result.close()
    } catch {
      // Closing a bundle should not mask a successful rebuild.
    }
    if (firstBuild) {
      firstBuild = false
      startServer()
    } else {
      broadcastReload()
    }
  } else if (event.code === 'ERROR') {
    building = false
    progress.finish()
    console.error(event.error?.message ?? event.error)
  }
})

async function shutdown() {
  if (shuttingDown) return
  shuttingDown = true
  progress.finish()
  if (building) console.log('Waiting for build to stop...')
  for (const response of sseClients) response.end()
  sseClients.clear()
  if (server) {
    await new Promise(resolve => server.close(resolve))
  }
  await watcher.close()
  await fsp.rm(tempDir, {recursive: true, force: true})
  process.exit(0)
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
