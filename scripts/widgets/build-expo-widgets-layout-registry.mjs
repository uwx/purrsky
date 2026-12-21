import fs from 'node:fs'
import {createRequire} from 'node:module'
import path from 'node:path'

import * as babel from '@babel/core'
import babelPlugin from '@rolldown/plugin-babel'
import {build} from 'rolldown'

import {
  typescriptPreStripBabelOptions,
  widgetsPlugin,
} from '../bundler/shared.mjs'

const [possibleProjectRoot, platform = 'ios', entryPath, outFile] =
  process.argv.slice(2)
if (!possibleProjectRoot || !entryPath || !outFile) {
  throw new Error(
    'Usage: node scripts/widgets/build-expo-widgets-layout-registry.mjs <projectRoot> <platform> <entryPath> <outFile>',
  )
}

const projectRoot = fs.realpathSync(path.resolve(possibleProjectRoot))
const entry = path.resolve(entryPath)
const projectRequire = createRequire(path.join(projectRoot, 'package.json'))
const expoWidgetsDir = path.dirname(
  projectRequire.resolve('expo-widgets/package.json'),
)

const layoutRegistryStub = path.join(
  expoWidgetsDir,
  'bundle/layout-registry-stub.ts',
)
const asyncRequireStub = path.join(
  expoWidgetsDir,
  'bundle/async-require-stub.ts',
)

const extensions = [
  `.${platform}.tsx`,
  `.${platform}.ts`,
  `.${platform}.jsx`,
  `.${platform}.js`,
  '.native.tsx',
  '.native.ts',
  '.native.jsx',
  '.native.js',
  '.tsx',
  '.ts',
  '.jsx',
  '.js',
  '.json',
]

function layoutResolverPlugin() {
  const virtualIds = new Set()

  return {
    name: 'expo-widgets-layout-resolver',
    resolveId(source) {
      if (
        source === 'expo-widgets'
      ) {
        return layoutRegistryStub
      }
      if (
        source === 'metro-runtime/src/modules/asyncRequire' ||
        source === 'expo/internal/async-require-module'
      ) {
        return asyncRequireStub
      }
      if (/^[./\\]/.test(source) || path.isAbsolute(source)) {
        return null
      }
      const virtualId = `\0expo-widgets-layout:empty:${source}`
      virtualIds.add(virtualId)
      return {id: virtualId, moduleType: 'js'}
    },
    load(id) {
      if (!virtualIds.has(id)) return null
      virtualIds.delete(id)
      return {code: 'module.exports = {};', moduleType: 'js'}
    },
  }
}

function typescriptPreStripPlugin() {
  return {
    name: 'expo-widgets-layout-typescript-prestrip',
    transform(code, id) {
      const filePath = id.split('?')[0]
      if (
        !/\.tsx?$/.test(filePath) ||
        !filePath.startsWith(projectRoot) ||
        /[\\/]node_modules[\\/]/.test(filePath)
      ) {
        return null
      }
      const result = babel.transformSync(code, {
        filename: filePath,
        babelrc: false,
        configFile: false,
        sourceMaps: true,
        ...typescriptPreStripBabelOptions(filePath),
      })
      if (!result?.code) return null
      return {code: result.code, map: result.map ?? undefined}
    },
  }
}

await fs.promises.mkdir(path.dirname(path.resolve(outFile)), {recursive: true})

 await build({
  cwd: projectRoot,
  input: entry,
  platform: 'neutral',
  treeshake: false,
  resolve: {
    extensions,
    mainFields: ['react-native', 'browser', 'module', 'main'],
  },
  transform: {
    target: 'es2020',
    jsx: 'react-jsx',
    define: {
      __DEV__: 'false',
      'process.env.NODE_ENV': '"production"',
      'process.env.EXPO_OS': JSON.stringify(platform),
      'process.env.EXPO_SERVER': 'false',
      global: 'globalThis',
    },
  },
  plugins: [
    layoutResolverPlugin(),
    typescriptPreStripPlugin(),
    await babelPlugin({
      exclude: [/[\\/]node_modules[\\/]/],
      parserOpts: {sourceType: 'module', plugins: ['jsx']},
      plugins: [widgetsPlugin],
    }),
  ],
  output: {
    file: path.resolve(outFile),
    format: 'iife',
    codeSplitting: false,
    minify: true,
    sourcemap: false,
  },
})
