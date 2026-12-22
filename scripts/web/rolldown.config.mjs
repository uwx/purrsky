import path from 'node:path'

import {createBabelPlugins} from './plugins/babel.mjs'
import {createAssetsPlugin} from './plugins/assets.mjs'
import {createCssPlugin} from './plugins/css.mjs'
import {createHtmlPlugin} from './plugins/html.mjs'
import {createResolvePlugin} from './plugins/resolve.mjs'
import {createWorkerUrlPlugin} from './plugins/worker.mjs'
import {loadWebEnv} from './env.mjs'

const ignoredWarningCodes = new Set([
  'MODULE_LEVEL_DIRECTIVE',
  'INVALID_ANNOTATION',
])

export async function createWebConfig({mode, projectRoot, outputDir}) {
  const {defines} = loadWebEnv(projectRoot, mode)
  const babelPlugins = await createBabelPlugins({mode, projectRoot})

  return {
    cwd: projectRoot,
    tsconfig: false,
    input: {index: path.join(projectRoot, 'index.web.ts')},
    platform: 'browser',
    moduleTypes: {
      '.js': 'jsx',
    },
    resolve: {
      extensions: [
        '.web.tsx',
        '.web.ts',
        '.web.jsx',
        '.web.js',
        '.web.mjs',
        '.web.cjs',
        '.web.json',
        '.tsx',
        '.ts',
        '.jsx',
        '.js',
        '.mjs',
        '.cjs',
        '.json',
      ],
      mainFields: ['browser', 'module', 'main'],
    },
    transform: {
      target: 'es2020',
      jsx: 'react-jsx',
      define: defines,
    },
    treeshake: true,
    onLog(level, log, defaultHandler) {
      if (level === 'warn' && ignoredWarningCodes.has(log.code)) return
      defaultHandler(level, log)
    },
    plugins: [
      createResolvePlugin({projectRoot, mode}),
      ...babelPlugins,
      createWorkerUrlPlugin({projectRoot}),
      createCssPlugin({projectRoot, mode}),
      createAssetsPlugin({projectRoot, mode}),
      createHtmlPlugin({projectRoot}),
    ],
    output: {
      dir: outputDir,
      format: 'es',
      entryFileNames: '_expo/static/js/web/[name]-[hash].js',
      chunkFileNames: '_expo/static/js/web/[name]-[hash].js',
      assetFileNames: 'assets/[name]-[hash][extname]',
      sourcemap: mode === 'production',
      sourcemapDebugIds: mode === 'production',
      minify: mode === 'production',
    },
  }
}
