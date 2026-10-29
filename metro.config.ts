// Learn more: https://docs.expo.io/guides/customizing-metro
import fs from 'node:fs'
import path from 'node:path'

import {withNanoIcons} from 'react-native-nano-icons/metro'
import {getBundleModeMetroConfig} from 'react-native-worklets/bundleMode/index.js'
import {type CacheStore} from '@expo/metro/metro-cache'
import {type CustomResolver} from '@expo/metro/metro-resolver'
import {resolve as metroResolve} from 'metro-resolver'
import {getDefaultConfig} from '@expo/metro-config'
import {existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import path from 'node:path'
import {getSentryExpoConfig} from '@sentry/react-native/metro.js'

const WORKLET_FILE_PREFIX = 'react-native-worklets/.worklets/'
const workletsDir = path.join(
  path.dirname(
    createRequire(import.meta.url).resolve(
      'react-native-worklets/package.json',
    ),
  ),
  '.worklets',
)

type CachedTransform = {dependencies?: readonly {name: string}[]}

/**
 * Expo wraps the cache stores in `VaryingCacheStore`, which can store a
 * registry record holding the base transform under `value` instead of the
 * transform itself.
 */
type VaryRegistry = {expoVaryHead: number; value: CachedTransform}

function hasMissingWorkletFile(cached: CachedTransform | VaryRegistry) {
  const transform = 'expoVaryHead' in cached ? cached.value : cached
  return !!transform.dependencies?.some(
    dep =>
      dep.name.startsWith(WORKLET_FILE_PREFIX) &&
      !existsSync(
        path.join(workletsDir, dep.name.slice(WORKLET_FILE_PREFIX.length)),
      ),
  )
}

/**
 * In bundle mode the worklets Babel plugin writes each worklet to
 * `node_modules/react-native-worklets/.worklets/<hash>.js` as a side effect
 * of transforming the file that defines it. Metro's cache key is the
 * project-relative path plus the file's contents, so a cache hit skips that
 * side effect. When the cache was filled by another worktree (they all share
 * `$TMPDIR/metro-cache`) or before a reinstall wiped `.worklets`, the hit
 * imports a file that doesn't exist and the bundle fails with ENOENT. Treat
 * such hits as misses so the file gets transformed, and its worklets written,
 * again.
 */
function withWorkletFileCheck<T extends CachedTransform>(
  stores: readonly CacheStore<T>[],
): CacheStore<T>[] {
  return stores.map(store => ({
    name: store.name,
    async get(key) {
      const result = await store.get(key)
      if (result != null && hasMissingWorkletFile(result)) {
        return null
      }
      return result
    },
    set: (key, value) => store.set(key, value),
    clear: () => store.clear(),
  }))
}

let config = getSentryExpoConfig(import.meta.dirname, {
  // TODO: confirm this doesn't break anything when we switch to metro web
  includeWebReplay: false,
  /*
   * Must stay true on Windows: @sentry/react-native decides whether to stub
   * the feedbackSync/Async wrappers with `originModulePath.includes(
   * '@sentry/browser')`, which never matches a backslash path. The wrappers
   * then call `buildFeedbackIntegration()` at module evaluation time on an
   * empty module and the web bundle throws. Keep feedback bundled instead.
   */
  includeWebFeedback: true,
  annotateReactComponents: {
    textComponentNames: ['Text', 'ButtonText'],
  },
  getDefaultConfig: (projectRoot, options) => {
    const config = getDefaultConfig(projectRoot, options)

    if (typeof process.env.RN_SRC_EXT === 'string') {
      // inject `.e2e.ts` and `.e2e.tsx` into the sourceExts when running tests)
      config.resolver.sourceExts.unshift(...process.env.RN_SRC_EXT.split(','))
    }

    config.resolver.assetExts = [...config.resolver.assetExts, 'woff2']

    /*
     * Expo sets this to null, which disables Watchman, so Metro falls back to
     * one fs.watch per directory. That watcher pins a core when a build output
     * tree is rewritten underneath it (see blockList below). Watchman is
     * installed on this machine; when it is missing Metro already degrades to
     * the same fallback on its own.
     */
    // @ts-expect-error readonly property
    config.resolver.useWatchman = true

    /*
     * Build output is not part of the app graph, but Metro crawls and watches
     * it anyway. `pnpm build-web` rewrites these trees while the dev server is
     * running; the delete/recreate churn makes Windows report mangled
     * filenames, and every failed stat in the fallback watcher scans its whole
     * directory registry. That pins Metro at 100% CPU until it is restarted.
     *
     * The optional root prefix lets one pattern cover both the absolute paths
     * used to prune directories and the project-relative paths used for
     * crawled and watched files. Anchoring to the root keeps nested `dist`
     * folders in node_modules (e.g. `hls.js/dist`) resolvable.
     */
    const projectRootPattern = projectRoot
      .split(/[\\/]/)
      .map(segment => segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('[\\\\/]')
    config.resolver.blockList = [
      ...(Array.isArray(config.resolver.blockList)
        ? config.resolver.blockList
        : [config.resolver.blockList]),
      new RegExp(
        `^(?:${projectRootPattern}[\\\\/])?(?:app-build|bskyweb[\\\\/]static|dist)(?:[\\\\/]|$)`,
      ),
    ]

    if (config.resolver.resolveRequest) {
      throw Error('Update this override because it is conflicting now.')
    }

    if (process.env.BSKY_PROFILE) {
      // @ts-expect-error readonly property
      config.cacheVersion += ':PROFILE'
    }

    const resolver: CustomResolver = (context, moduleName, platform) => {
      if (
        platform === 'web' &&
        /^react-native-gesture-handler(\/|$)/.test(moduleName)
      ) {
        throw new Error(
          `react-native-gesture-handler must not be imported on web (requested from ${context.originModulePath})`,
        )
      }
      /*
       * @terrazzo/tiles (pulled in by the web color picker) imports `shiki` from
       * its Demo component to syntax-highlight code samples we never render.
       * Shiki is ~10 MB of grammars and themes, and it is ESM-only, so resolving
       * it breaks the web build. An empty module keeps the graph small.
       */
      if (platform === 'web' && /^shiki(\/|$)/.test(moduleName)) {
        return {type: 'empty'}
      }
      /*
       * @use-gesture (via @terrazzo/tiles) keeps gesture config resolvers in a
       * module-level Map, but publishes ESM and CJS builds that each own a copy
       * of it. Metro picks the ESM build for `@use-gesture/react` and for the
       * `@use-gesture/core/actions` subpath (no `exports` map there, so the
       * `module` field wins), yet the `@use-gesture/core` root has an `exports`
       * map with no `import`/`module` condition, so Metro takes its CJS
       * wrapper. `registerAction` then writes into the ESM map while
       * `Controller` reads the CJS one, and the first `useDrag` throws while
       * parsing an undefined resolver. Resolve the root against the same ESM
       * tree Metro already picked for the subpaths.
       */
      if (platform === 'web' && moduleName === '@use-gesture/core') {
        const actions = context.resolveRequest(
          context,
          '@use-gesture/core/actions',
          platform,
        )
        if (actions.type === 'sourceFile') {
          /*
           * Mirror the format Metro picked for the subpath, so the root and the
           * actions modules always share one resolver map.
           */
          const esm = actions.filePath.endsWith('.esm.js')
          return {
            type: 'sourceFile',
            filePath: path.resolve(
              path.dirname(actions.filePath),
              `../../dist/use-gesture-core.${esm ? 'esm' : 'cjs'}.js`,
            ),
          }
        }
      }
      /*
       * react-native-webview has no web implementation (its fallback renders
       * "does not support this platform"), so swap in react-native-web-webview
       * to keep external media embeds working. Mirrors the old webpack alias.
       */
      if (platform === 'web' && moduleName === 'react-native-webview') {
        return context.resolveRequest(
          context,
          'react-native-web-webview',
          platform,
        )
      }
      /*
       * Packages that publish only an `exports` map, with no `main`, cannot be
       * reached by Metro's hierarchical fallback. Metro consults `exports` only
       * when the importing package's own name equals the requested one, so an
       * import of `@atproto/lex-space` from app code, or of
       * `@atproto/lex-rpc/subscription` from inside `@atproto/lex`, falls
       * through to a filesystem lookup that finds no `dist/index.js`.
       * Resolve them straight from the map they publish.
       */
      if (moduleName.startsWith('@atproto/')) {
        /*
         * Fallback only, never an override. Metro resolves the specifier from
         * the importing package first, which is what gives a package its own
         * nested copy (pnpm installs `lex-password-session` its own
         * `lex-client@0.3.5`, and its code calls that major's API). Resolving
         * everything from the project root, as an earlier version of this rule
         * did, silently handed it the hoisted 0.7.2 instead: builds and type
         * checks passed, and the release failed at runtime.
         */
        try {
          // The default resolver, not `context.resolveRequest`, which is this
          // very function and would recurse.
          return metroResolve(context, moduleName, platform)
        } catch {
          const resolved = resolveAtprotoExports(projectRoot, moduleName)
          if (resolved) return {type: 'sourceFile', filePath: resolved}
          throw new Error(
            `Cannot resolve ${moduleName} from ${context.originModulePath}`,
          )
        }
      }
      if (
        process.env.BSKY_PROFILE &&
        moduleName.endsWith('ReactNativeRenderer-prod')
      ) {
        return context.resolveRequest(
          context,
          moduleName.replace('-prod', '-profiling'),
          platform,
        )
      }
      return context.resolveRequest(context, moduleName, platform)
    }

    // @ts-expect-error readonly property
    config.resolver.resolveRequest = resolver

    config.transformer.getTransformOptions = () =>
      Promise.resolve({
        transform: {
          experimentalImportSupport: true,
          inlineRequires: true as false, // ??? typescript why?
        },
      })

    return config as unknown as Record<string, unknown>
  },
})


/**
 * The file an `@atproto/*` package's `exports` map names for a specifier, or
 * undefined when the package is absent or has no such entry. These packages
 * publish no `main`, so this is the only way Metro can find them from an
 * importer whose package name differs.
 */
function resolveAtprotoExports(
  projectRoot: string,
  moduleName: string,
): string | undefined {
  const [scope, name, ...rest] = moduleName.split('/')
  const packageDir = path.join(projectRoot, 'node_modules', scope, name)
  const packageJsonPath = path.join(packageDir, 'package.json')
  if (!fs.existsSync(packageJsonPath)) return undefined
  let exportsField: unknown
  try {
    // `JSON.parse` is untyped, so the field is read through a named shape
    // rather than off an `any`.
    const manifest: {exports?: unknown} = JSON.parse(
      fs.readFileSync(packageJsonPath, 'utf8'),
    )
    exportsField = manifest.exports
  } catch {
    return undefined
  }
  if (!exportsField || typeof exportsField !== 'object') return undefined
  const subpath = rest.length ? `./${rest.join('/')}` : '.'
  const entry = (exportsField as Record<string, unknown>)[subpath]
  const target =
    typeof entry === 'string'
      ? entry
      : entry && typeof entry === 'object'
        ? ((entry as Record<string, unknown>).default ??
          (entry as Record<string, unknown>).import)
        : undefined
  if (typeof target !== 'string') return undefined
  const filePath = path.join(packageDir, target)
  return fs.existsSync(filePath) ? filePath : undefined
}

config = getBundleModeMetroConfig(config)

if (!Array.isArray(config.cacheStores)) {
  throw Error('Update the worklets cache check: cacheStores is not an array.')
}
// @ts-expect-error readonly property
config.cacheStores = withWorkletFileCheck(config.cacheStores)

/*
 * The icon fonts are baked into the native binary, so a dev client built from
 * an older commit lacks the glyphs the current glyphmaps point at, and those
 * icons render blank. In development this serves the current fonts from the
 * dev server, and nano-icons registers them at runtime when the binary's font
 * doesn't match. When an SVG changes, it also rebuilds that font and its
 * glyphmap in `assets/nano-icons/`, like `pnpm icons:generate` would. It does
 * nothing in production, where the fonts must ship in the binary.
 */
config = withNanoIcons(config)

/*
 * Worklets emit files into this checkout's node_modules. A transform cached by
 * another worktree can reference a generated file that does not exist here.
 */
config.cacheVersion = `${config.cacheVersion}:${import.meta.dirname}`

export default config
