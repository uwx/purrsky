import fs from 'node:fs'
import {builtinModules, createRequire} from 'node:module'
import path from 'node:path'

import {projectAliases} from '../../bundler/shared.mjs'

const bareBuiltins = new Set(
  builtinModules.filter(name => !name.startsWith('node:')),
)

function packageDir(projectRequire, name) {
  return path.dirname(projectRequire.resolve(`${name}/package.json`))
}

function applyAlias(source, entry) {
  const {find, replacement} = entry
  if (typeof find === 'string') {
    return source === find ? replacement : null
  }
  const match = find.exec(source)
  if (!match) return null
  return replacement.replace(/\$(\d+)/g, (_, index) => match[Number(index)] ?? '')
}

/**
 * Web module resolution. Runs before the default Rolldown resolver so the
 * shared aliases, browser-specific package swaps, and Expo's empty-module
 * fallbacks match the old web Metro behavior.
 */
export function createResolvePlugin({projectRoot, mode}) {
  const projectRequire = createRequire(path.join(projectRoot, 'package.json'))
  const reactNativeWebDir = packageDir(projectRequire, 'react-native-web')
  const expoAssetDir = packageDir(projectRequire, 'expo-asset')
  const reactNativeWebEntry = path.join(reactNativeWebDir, 'dist/index.js')
  const reactNativeWebAssetRegistry = path.join(
    reactNativeWebDir,
    'asset-registry.js',
  )
  const expoResolveAssetSource = path.join(
    expoAssetDir,
    'build/resolveAssetSource.js',
  )
  const useGestureCoreDir = packageDir(projectRequire, '@use-gesture/core')
  const useGestureCoreEntry = path.join(
    useGestureCoreDir,
    'dist/use-gesture-core.esm.js',
  )
  const webAliases = [
    {
      find: /^react-native\/asset-registry$/,
      replacement: reactNativeWebAssetRegistry,
    },
    {
      find: /^react-native\/Libraries\/Image\/AssetRegistry$/,
      replacement: reactNativeWebAssetRegistry,
    },
    {
      find: /^@react-native\/assets-registry\/registry$/,
      replacement: reactNativeWebAssetRegistry,
    },
    {
      find: /^react-native\/Libraries\/Image\/resolveAssetSource$/,
      replacement: expoResolveAssetSource,
    },
    {
      find: /^react-native-webview$/,
      replacement: projectRequire.resolve('react-native-web-webview'),
    },
  ]
  const aliases = [...projectAliases(projectRoot), ...webAliases]
  const virtualModules = new Map()

  function addModule(id, code) {
    virtualModules.set(id, code)
    return {id, moduleType: 'js'}
  }

  function addEmptyModule(source) {
    return addModule(`\0web:empty:${source}`, 'module.exports = {};')
  }

  return {
    name: 'web-resolve',
    buildStart() {
      if (mode === 'development') virtualModules.clear()
    },
    async resolveId(source, importer, options) {
      if (/^react-native(?:\/index)?$/.test(source)) {
        /*
         * Expose react-native-web as CommonJS so libraries written for
         * Metro's loose resolver do not fail on native-only named imports
         * (e.g. TurboModuleRegistry) that are never used on web.
         */
        return addModule(
          '\0web:cjs:react-native',
          `module.exports = require(${JSON.stringify(reactNativeWebEntry)});`,
        )
      }

      for (const alias of aliases) {
        const target = applyAlias(source, alias)
        if (target != null) {
          return this.resolve(target, importer, {...options, skipSelf: true})
        }
      }

      if (/^react-native-gesture-handler(\/|$)/.test(source)) {
        throw new Error(
          `react-native-gesture-handler must not be imported on web (requested from ${importer})`,
        )
      }

      if (source === '@use-gesture/core') {
        return useGestureCoreEntry
      }

      if (/^shiki($|\/)/.test(source)) {
        return addEmptyModule(source)
      }

      if (source.startsWith('node:')) {
        return addEmptyModule(source)
      }

      if (bareBuiltins.has(source)) {
        const resolved = await this.resolve(source, importer, {
          ...options,
          skipSelf: true,
        })
        if (!resolved || resolved.external) {
          return addEmptyModule(source)
        }
        return resolved
      }

      return null
    },
    load(id) {
      const code = virtualModules.get(id)
      if (code != null) return {code, moduleType: 'js'}
      if (
        /[\\/]node_modules[\\/]expo-modules-core[\\/]build[\\/]ts-declarations[\\/].*\.js$/.test(
          id,
        )
      ) {
        return {code: 'export {};', moduleType: 'js'}
      }
      return null
    },
  }
}

export function isAssetExtension(ext) {
  return ASSET_EXTENSIONS.has(ext)
}

const ASSET_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'avif',
  'svg',
  'woff2',
  'html',
  'bmp',
  'psd',
  'xml',
  'mp4',
  'mov',
  'webm',
  'mp3',
  'wav',
  'm4a',
  'aac',
  'pdf',
  'ttf',
  'otf',
  'zip',
])

export function assetExtensionOf(id) {
  const clean = id.split('?')[0].split('#')[0]
  const ext = path.extname(clean).slice(1).toLowerCase()
  return ASSET_EXTENSIONS.has(ext) ? ext : null
}

export function resolveAssetPath(projectRoot, source, importer) {
  const clean = source.split('?')[0].split('#')[0]
  if (/^[./\\]/.test(clean) || path.isAbsolute(clean)) {
    return path.resolve(importer ? path.dirname(importer) : projectRoot, clean)
  }
  return null
}

export function hasFile(filePath) {
  try {
    return fs.statSync(filePath).isFile()
  } catch {
    return false
  }
}
