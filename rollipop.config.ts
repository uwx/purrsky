import {defineConfig} from 'rollipop'
import type {Config} from 'rollipop'
import {and, id, include, not, or} from 'rollipop/filter'

import {publicEnvDefines} from './scripts/bundler/env.mjs'
import {createNanoIconsDevService} from './scripts/bundler/nano-icons-dev.mjs'
import {createNativeBabelPool} from './scripts/bundler/native-babel-pool.mjs'
import {projectAliases, stripSentryDebug} from './scripts/bundler/shared.mjs'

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
  const babelPool = createNativeBabelPool({
    mode: defaultConfig.mode === 'production' ? 'production' : 'development',
    projectRoot,
  })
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
              target: '19',
              customOptOutDirectives: [
                'use no memo',
                'use no forget',
                'worklet',
                'widget',
              ],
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
            return babelPool.transform(filePath)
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
