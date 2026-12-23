import path from 'node:path'
import {createRequire} from 'node:module'

const require = createRequire(import.meta.url)

export const widgetsPlugin =
  require('babel-preset-expo/build/plugins/widgets-plugin').widgetsPlugin

export const sentryAnnotateOptions = {
  autoInjectSentryLabel: true,
  textComponentNames: ['Text', 'ButtonText'],
}

export const sentryComponentAnnotatePlugin =
  require.resolve('./sentry-component-annotate-plugin.cjs')

/**
 * Inline Sentry's debug flags before bundler tree shaking. Replacing only the
 * global is insufficient because Rolldown/Rollipop cannot propagate
 * DEBUG_BUILD's value across module boundaries to remove guarded logging code.
 *
 * @param {{types: typeof import('@babel/types')}} api
 * @returns {import('@babel/core').PluginObj}
 */
export function stripSentryDebug({types}) {
  return {
    visitor: {
      ImportDeclaration(nodePath, state) {
        if (
          !/[/\\]node_modules[/\\]@sentry[/\\]/.test(state.filename ?? '') ||
          !/^(?:\.\.?\/)+debug-build(?:\.js)?$/.test(
            nodePath.node.source.value,
          )
        ) {
          return
        }

        for (const specifier of nodePath.get('specifiers')) {
          if (
            !specifier.isImportSpecifier() ||
            !types.isIdentifier(specifier.node.imported, {name: 'DEBUG_BUILD'})
          ) {
            continue
          }
          const binding = nodePath.scope.getBinding(specifier.node.local.name)
          for (const reference of binding?.referencePaths ?? []) {
            if (!reference.parentPath.isExportSpecifier()) {
              reference.replaceWith(types.booleanLiteral(false))
            }
          }
        }
      },
      ReferencedIdentifier(nodePath) {
        if (
          nodePath.node.name === '__SENTRY_DEBUG__' &&
          !nodePath.scope.hasBinding('__SENTRY_DEBUG__')
        ) {
          nodePath.replaceWith(types.booleanLiteral(false))
        }
      },
    },
  }
}

export function projectAliases(projectRoot) {
  return [
    {
      find: /^#\/(.*)$/,
      replacement: path.join(projectRoot, 'src/$1'),
    },
    {
      find: /^crypto$/,
      replacement: path.join(projectRoot, 'src/platform/crypto.ts'),
    },
  ]
}

export function typescriptPreStripBabelOptions(id) {
  const isTSX = id.endsWith('.tsx')
  return {
    parserOpts: {
      sourceType: 'module',
      plugins: [
        ['typescript', {isTSX}],
        ...(isTSX ? ['jsx'] : []),
      ],
    },
    plugins: [
      [
        '@babel/plugin-transform-typescript',
        {isTSX, allExtensions: true, allowDeclareFields: true},
      ],
    ],
  }
}

export function appBabelPlugins({mode = 'development', platform}) {
  if (platform !== 'native') {
    throw new Error(`Unknown Babel plugin platform: ${platform}`)
  }

  const isProduction = mode === 'production'
  const plugins = [
    '@lingui/babel-plugin-lingui-macro',
    /*
     * Native React Compiler runs in Rollipop's Oxc transform after this Babel
     * pass (as a load hook), so Lingui and widgets are transformed first.
     */
    widgetsPlugin,
    '@expo/ui/babel-plugin',
    [sentryComponentAnnotatePlugin, sentryAnnotateOptions],
  ]

  if (isProduction) {
    plugins.push('babel-plugin-transform-remove-console')
  }

  return plugins
}

export function webBabelPluginGroups({mode = 'development'} = {}) {
  const isProduction = mode === 'production'
  return {
    preCompiler: ['@lingui/babel-plugin-lingui-macro'],
    postCompiler: [
      '@expo/ui/babel-plugin',
      [sentryComponentAnnotatePlugin, sentryAnnotateOptions],
      ...(isProduction ? ['babel-plugin-transform-remove-console'] : []),
      [
        'react-native-worklets/plugin',
        {bundleMode: false, strictGlobal: true},
      ],
    ],
  }
}
