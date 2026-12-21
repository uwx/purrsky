import fs from 'node:fs'
import path from 'node:path'

import * as babel from '@babel/core'
import {defineConfig} from 'rollipop'
import type {Config} from 'rollipop'
import {and, id, include, not, or} from 'rollipop/filter'

import {publicEnvDefines} from './scripts/bundler/env.mjs'
import {createNanoIconsDevService} from './scripts/bundler/nano-icons-dev.mjs'
import {
  appBabelPlugins,
  projectAliases,
  stripSentryDebug,
  typescriptPreStripBabelOptions,
} from './scripts/bundler/shared.mjs'

type BabelInputOptions = Extract<
  NonNullable<
    NonNullable<NonNullable<Config['transform']>['babel']>['rules']
  >[number]['options'],
  object
>

function babelOptions(options: Record<string, unknown>): BabelInputOptions {
  /*
   * Rollipop depends on its own copy of @babel/types, so plugin functions
   * typed against the project's copy are nominally incompatible even though
   * they are identical at runtime.
   */
  return options as unknown as BabelInputOptions
}

export default defineConfig(({defaultConfig}) => {
  const projectRoot = defaultConfig.root
  const isProd = defaultConfig.mode === 'production'
  const rnSrcExtensions =
    typeof process.env.RN_SRC_EXT === 'string'
      ? process.env.RN_SRC_EXT.split(',').filter(Boolean)
      : []

  const appSource = and(
    or(
      id(/[\\/]src[\\/]/),
      id(/[\\/]index\.ts$/),
    ),
    not(id(/[\\/]node_modules[\\/]/)),
  )
  const appSourceFilter = [include(and(id(/\.[jt]sx?$/), appSource))]

  return {
    tsconfig: false,
    resolve: {
      alias: projectAliases(projectRoot),
      assetExtensions: ['avif', 'woff2'],
    },
    transform: {
      define: {
        ...publicEnvDefines(process.env),
      },
      swc: {
        native: {
          react: {
            compiler: {
              /*
               * The Expo adapter enables the compiler for Rollipop's native
               * transform, which runs before Babel plugin transforms. Lingui
               * macros must run before React Compiler, so compile in the Babel
               * rule instead and skip every file here.
               */
              exclude: [/.*/],
            },
          },
        },
      },
      babel: {
        rules: [
          {
            filter: [include(id(/[\\/]node_modules[\\/]@sentry[\\/]/))],
            standalone: true,
            options: babelOptions({
              parserOpts: {sourceType: 'module', plugins: ['jsx']},
              plugins: [stripSentryDebug],
            }),
          },
        ],
      },
    },
    output: {
      sourcemapDebugIds: true,
    },
    experimental: {
      worklets: {
        bundleMode: true,
        strictGlobal: true,
      },
    },
    plugins: [
      {
        name: 'appBabel',
        load: {
          filter: appSourceFilter,
          handler(moduleId) {
            const filePath = moduleId.split('?')[0]
            this.addWatchFile(filePath)
            let code = fs.readFileSync(filePath, 'utf8')
            let map = undefined

            if (/\.tsx?$/.test(filePath)) {
              const stripped = babel.transformSync(code, {
                filename: filePath,
                babelrc: false,
                configFile: false,
                sourceMaps: true,
                ...typescriptPreStripBabelOptions(filePath),
              })
              code = stripped?.code ?? code
              map = stripped?.map ?? undefined
            }

            const transformed = babel.transformSync(code, {
              filename: filePath,
              babelrc: false,
              configFile: false,
              sourceMaps: true,
              inputSourceMap: map ?? false,
              parserOpts: {sourceType: 'module', plugins: ['jsx']},
              plugins: appBabelPlugins({
                mode: isProd ? 'production' : 'development',
                platform: 'native',
              }),
            })
            if (!transformed?.code) {
              throw new Error(`Babel produced no output for ${filePath}`)
            }
            return {code: transformed.code, map: transformed.map ?? undefined}
          },
        },
      },
      {
        name: 'rnSourceExtensions',
        configResolved(config) {
          if (rnSrcExtensions.length > 0) {
            /*
             * Rollipop appends configured extensions after its defaults, but
             * `.e2e.*` overrides must be tested before the base extension.
             */
            const remaining = config.resolve.sourceExtensions.filter(
              extension => !rnSrcExtensions.includes(extension),
            )
            config.resolve.sourceExtensions = [
              ...rnSrcExtensions,
              ...remaining,
            ]
          }
        },
      },
      process.env.BSKY_PROFILE
        ? {
            name: 'profileRenderer',
            resolveId: {
              order: 'pre',
              filter: [
                include(id(/(?:ReactNativeRenderer|ReactFabric)-prod$/)),
              ],
              async handler(source, importer) {
                return this.resolve(
                  source.replace(/-prod$/, '-profiling'),
                  importer,
                  {skipSelf: true},
                )
              },
            },
          }
        : false,
      {
        name: 'nanoIcons',
        configureServer(server) {
          const service = createNanoIconsDevService(projectRoot)
          server.middlewares.use((req, res, next) => {
            if (!service.handle(req, res)) next()
          })
          server.instance.addHook('onClose', async () => {
            service.close()
          })
        },
      },
    ],
  }
})
