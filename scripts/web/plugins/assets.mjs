import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import {imageSize} from 'image-size'

import {assetExtensionOf, hasFile, resolveAssetPath} from './resolve.mjs'

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'])

function toPosix(filePath) {
  return filePath.split(path.sep).join('/')
}

function outputFileName(projectRoot, filePath, ext, hash) {
  const assetsDir = path.join(projectRoot, 'assets')
  const publicDir = path.join(projectRoot, 'public')
  const basename = path.basename(filePath)
  const relativeToAssets = path.relative(assetsDir, filePath)
  if (!relativeToAssets.startsWith('..') && !path.isAbsolute(relativeToAssets)) {
    const parsed = path.parse(relativeToAssets)
    const rel = path.join(parsed.dir, `${parsed.name}.${hash}${parsed.ext}`)
    return `assets/${toPosix(rel)}`
  }
  const relativeToPublic = path.relative(publicDir, filePath)
  if (!relativeToPublic.startsWith('..') && !path.isAbsolute(relativeToPublic)) {
    const parsed = path.parse(relativeToPublic)
    const rel = path.join(parsed.dir, `${parsed.name}.${hash}${parsed.ext}`)
    return `assets/public/${toPosix(rel)}`
  }
  const {name} = path.parse(basename)
  return `assets/external/${name}.${hash}.${ext}`
}

function assetModule({url, ext, bytes}) {
  if (IMAGE_EXTENSIONS.has(ext)) {
    try {
      const dimensions = imageSize(bytes)
      if (dimensions.width && dimensions.height) {
        return `module.exports = {uri:${JSON.stringify(url)},width:${dimensions.width},height:${dimensions.height},toString(){return this.uri}};`
      }
    } catch {
      // Fall through to a plain URL export when dimensions cannot be read.
    }
  }
  return `module.exports = ${JSON.stringify(url)};`
}

export function createAssetsPlugin({projectRoot, mode}) {
  return {
    name: 'web-assets',
    async resolveId(source, importer, options) {
      const ext = assetExtensionOf(source)
      if (!ext) return null

      const localPath = resolveAssetPath(projectRoot, source, importer)
      if (localPath) {
        return hasFile(localPath) ? localPath : null
      }

      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      })
      if (!resolved || resolved.external) return null
      return resolved
    },
    load(id) {
      if (id.startsWith('\0')) return null
      const ext = assetExtensionOf(id)
      if (!ext) return null
      const filePath = id.split('?')[0].split('#')[0]
      if (!fs.existsSync(filePath)) return null
      if (mode === 'development' && this.meta?.watchMode) {
        this.addWatchFile(filePath)
      }

      const bytes = fs.readFileSync(filePath)
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8)
      const fileName = outputFileName(projectRoot, filePath, ext, hash)
      const url = `/static/${fileName}`
      this.emitFile({type: 'asset', fileName, source: bytes})
      return {
        code: assetModule({url, ext, bytes}),
        moduleType: 'js',
      }
    },
  }
}
