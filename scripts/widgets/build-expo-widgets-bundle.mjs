import fs from 'node:fs'
import {createRequire} from 'node:module'
import path from 'node:path'

import {build} from 'rolldown'

const [possibleProjectRoot, platform = 'ios', outFile] = process.argv.slice(2)
if (!possibleProjectRoot || !outFile) {
  throw new Error(
    'Usage: node scripts/widgets/build-expo-widgets-bundle.mjs <projectRoot> <platform> <outFile>',
  )
}

const projectRoot = fs.realpathSync(path.resolve(possibleProjectRoot))
const projectRequire = createRequire(path.join(projectRoot, 'package.json'))
const expoWidgetsDir = path.dirname(
  projectRequire.resolve('expo-widgets/package.json'),
)
const entry = path.join(expoWidgetsDir, 'bundle/index.ts')

const stub = name => path.join(expoWidgetsDir, 'bundle', name)
const cjsStub = id => `\0expo-widgets:empty:${id}`

function apiResolverPlugin() {
  const exact = new Map([
    ['expo', stub('expo-stub.ts')],
    ['expo-modules-core', stub('expo-modules-core-stub.ts')],
    ['react', stub('react-stub.ts')],
    ['react/jsx-runtime', stub('jsx-runtime-stub.ts')],
    ['react/jsx-dev-runtime', stub('jsx-runtime-stub.ts')],
    ['react-native', stub('react-native-stub.ts')],
  ])
  const virtual = new Map()

  function addVirtual(id, code) {
    virtual.set(id, code)
    return {id, moduleType: 'js'}
  }

  return {
    name: 'expo-widgets-api-stubs',
    resolveId(source, importer, options) {
      const exactMatch = exact.get(source)
      if (exactMatch) {
        /*
         * Expose the ESM stubs as CommonJS so packages compiled against the
         * looser Metro resolver do not fail on named exports the stubs omit.
         */
        const virtualId = `\0expo-widgets:stub:${source}`
        return addVirtual(
          virtualId,
          `module.exports = require(${JSON.stringify(exactMatch)});`,
        )
      }
      if (
        source.startsWith('react-native/') ||
        source === 'react-native-worklets' ||
        source === 'react-native-reanimated'
      ) {
        return addVirtual(cjsStub(source), 'module.exports = {};')
      }
      if (
        /^[./\\]/.test(source) ||
        path.isAbsolute(source) ||
        (importer && source.startsWith('node:'))
      ) {
        return null
      }
      // Everything else resolves from the app project rather than expo-widgets.
      return this.resolve(source, path.join(projectRoot, 'package.json'), {
        ...options,
        skipSelf: true,
      })
    },
    load(id) {
      const code = virtual.get(id)
      if (code == null) return null
      virtual.delete(id)
      return {code, moduleType: 'js'}
    },
  }
}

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

await fs.promises.mkdir(path.dirname(path.resolve(outFile)), {recursive: true})

await build({
  cwd: projectRoot,
  input: entry,
  platform: 'neutral',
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
  plugins: [apiResolverPlugin()],
  output: {
    file: path.resolve(outFile),
    format: 'iife',
    codeSplitting: false,
    minify: true,
    sourcemap: false,
  },
})
