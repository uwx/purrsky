import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import {transform as transformCss} from 'lightningcss'

export function createCssPlugin({projectRoot, mode}) {
  const loaded = []

  return {
    name: 'web-css',
    async resolveId(source, importer, options) {
      const clean = source.split('?')[0].split('#')[0]
      if (!clean.endsWith('.css')) return null
      if (/^[./\\]/.test(clean) || path.isAbsolute(clean)) {
        const target = path.resolve(
          importer ? path.dirname(importer) : projectRoot,
          clean,
        )
        return fs.existsSync(target) ? target : null
      }
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      })
      if (!resolved || resolved.external) return null
      return resolved.id.split('?')[0].split('#')[0]
    },
    load(id) {
      if (id.startsWith('\0')) return null
      const filePath = id.split('?')[0].split('#')[0]
      if (!filePath.endsWith('.css') || !fs.existsSync(filePath)) return null
      if (!loaded.some(entry => entry.id === filePath)) {
        loaded.push({id: filePath, source: fs.readFileSync(filePath, 'utf8')})
      }
      if (mode === 'development' && this.meta?.watchMode) {
        this.addWatchFile(filePath)
      }
      return {code: 'export {};', moduleType: 'js'}
    },
    generateBundle() {
      if (loaded.length === 0) return

      const stylePath = path.resolve(projectRoot, 'src/style.css')
      const first = loaded.find(entry => entry.id === stylePath)
      const ordered = [
        ...(first ? [first] : []),
        ...loaded.filter(entry => entry !== first),
      ]
      const css = ordered.map(entry => entry.source).join('\n')

      let outputCode = css
      if (mode === 'production') {
        const transformed = transformCss({
          filename: 'app.css',
          code: Buffer.from(css),
          minify: true,
        })
        outputCode = Buffer.isBuffer(transformed.code)
          ? transformed.code
          : Buffer.from(transformed.code)
      }
      const bytes = Buffer.isBuffer(outputCode)
        ? outputCode
        : Buffer.from(outputCode)
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8)
      const fileName = `_expo/static/css/app-${hash}.css`
      this.emitFile({type: 'asset', fileName, source: bytes})
    },
  }
}
