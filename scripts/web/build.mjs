import fs from 'node:fs/promises'
import path from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'

import {build} from 'rolldown'
import sharp from 'sharp'

import {createWebConfig} from './rolldown.config.mjs'

const require = createRequire(import.meta.url)
const {generateFaviconAsync} = require('@expo/image-utils')
const {buildPwaIcons} = require('../build-pwa-icons')

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
)
const distDir = path.join(projectRoot, 'dist')
const publicDir = path.join(projectRoot, 'public')

await fs.rm(distDir, {recursive: true, force: true})
await fs.mkdir(distDir, {recursive: true})

async function copyPublic() {
  const entries = await fs.readdir(publicDir, {withFileTypes: true})
  await Promise.all(
    entries
      .filter(entry => entry.name !== 'index.html')
      .map(entry =>
        fs.cp(
          path.join(publicDir, entry.name),
          path.join(distDir, entry.name),
          {recursive: true},
        ),
      ),
  )
}

async function writeFavicon() {
  const faviconPng = await sharp(path.join(projectRoot, 'assets/favicon.png'))
    .resize(48, 48, {
      fit: 'contain',
      background: {r: 0, g: 0, b: 0, alpha: 0},
    })
    .png()
    .toBuffer()
  const favicon = await generateFaviconAsync(faviconPng, [16, 32, 48])
  await fs.writeFile(path.join(distDir, 'favicon.ico'), favicon)
}

const config = await createWebConfig({
  mode: 'production',
  projectRoot,
  outputDir: distDir,
})
await Promise.all([
  build(config),
  copyPublic(),
  writeFavicon(),
  buildPwaIcons(path.join(distDir, 'pwa')),
])
