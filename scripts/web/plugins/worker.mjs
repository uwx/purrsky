import fs from 'node:fs'
import path from 'node:path'

const WORKER_URL_PATTERN =
  /new URL\(\s*(['"])([^'"]+)\1\s*,\s*import\.meta\.url\s*\)/g

export function createWorkerUrlPlugin({projectRoot}) {
  const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.jsx'])

  return {
    name: 'web-worker-url',
    transform(code, id) {
      if (id.startsWith('\0') || !code.includes('new URL(')) return null
      if (!code.includes('import.meta.url')) return null
      const filePath = id.split('?')[0]
      if (
        !filePath.startsWith(projectRoot) ||
        /[\\/]node_modules[\\/]/.test(filePath)
      ) {
        return null
      }

      let changed = false
      const nextCode = code.replace(
        WORKER_URL_PATTERN,
        (match, _quote, target) => {
          if (!/^\.\.?\//.test(target)) return match
          const targetPath = path.resolve(path.dirname(filePath), target)
          if (!sourceExtensions.has(path.extname(targetPath).toLowerCase())) {
            return match
          }
          if (!fs.existsSync(targetPath)) return match
          const relative = path.relative(projectRoot, targetPath)
          if (relative.startsWith('..') || path.isAbsolute(relative)) return match

          const referenceId = this.emitFile({
            type: 'chunk',
            id: targetPath,
          })
          changed = true
          return `new URL(import.meta.ROLLDOWN_FILE_URL_${referenceId}, import.meta.url)`
        },
      )

      if (!changed) return null
      return {code: nextCode, map: null}
    },
  }
}
