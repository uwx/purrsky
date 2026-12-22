import * as babel from '@babel/core'
import babelPlugin from '@rolldown/plugin-babel'

import {appBabelPlugins, stripSentryDebug} from '../../bundler/shared.mjs'

function flowPlugin() {
  const flowMarker = /@(?:flow|noflow|providesModule)\b/
  const nodeModules = /[\\/]node_modules[\\/]/

  return {
    name: 'web-flow-strip',
    transform(code, id) {
      if (id.startsWith('\0')) return null
      const filePath = id.split('?')[0]
      if (!nodeModules.test(filePath)) return null
      if (!/\.(?:js|jsx|mjs|cjs)$/.test(filePath)) return null
      if (!flowMarker.test(code)) return null

      const result = babel.transformSync(code, {
        filename: filePath,
        babelrc: false,
        configFile: false,
        sourceMaps: true,
        parserOpts: {
          sourceType: 'module',
          plugins: ['flow', 'jsx'],
        },
        plugins: [
          'babel-plugin-transform-flow-enums',
          '@babel/plugin-transform-flow-strip-types',
        ],
      })
      if (!result?.code) {
        throw new Error(`Flow transform produced no output for ${filePath}`)
      }
      return {code: result.code, map: result.map ?? undefined}
    },
  }
}

export async function createBabelPlugins({mode, projectRoot}) {
  const appPlugin = await babelPlugin({
    cwd: projectRoot,
    parallel: 8,
    plugins: appBabelPlugins({mode, platform: 'web'}),
  })
  const sentryPlugin = await babelPlugin({
    include: /[\\/]node_modules[\\/]@sentry[\\/]/,
    exclude: [
      /[\\/]node_modules[\\/]@rolldown[\\/]/,
      /^\0rolldown\/runtime\.js$/,
    ],
    parserOpts: {sourceType: 'module', plugins: ['jsx']},
    plugins: [stripSentryDebug],
  })

  return [appPlugin, sentryPlugin, flowPlugin()]
}
