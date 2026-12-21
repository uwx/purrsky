import path from 'node:path'
import {createRequire} from 'node:module'

const require = createRequire(import.meta.url)

export const widgetsPlugin =
  require('babel-preset-expo/build/plugins/widgets-plugin').widgetsPlugin

const sentryAnnotateModule = require('@sentry/bundler-plugins/babel-plugin')
const sentryAnnotate =
  sentryAnnotateModule.default ?? sentryAnnotateModule

export const sentryAnnotateOptions = {
  autoInjectSentryLabel: true,
  textComponentNames: ['Text', 'ButtonText'],
}

/**
 * Babel 8 renamed the JSX node helpers from `jSXAttribute`/`jSXIdentifier` to
 * `jsxAttribute`/`jsxIdentifier`; @sentry/bundler-plugins still calls the old
 * names. Give the plugin a view of `types` with both spellings.
 */
export function sentryComponentAnnotate({types}) {
  if (types.jSXAttribute) {
    return sentryAnnotate({types})
  }
  const compatTypes = Object.create(types)
  compatTypes.jSXAttribute = types.jsxAttribute
  compatTypes.jSXIdentifier = types.jsxIdentifier
  return sentryAnnotate({types: compatTypes})
}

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
  if (platform !== 'native' && platform !== 'web') {
    throw new Error(`Unknown Babel plugin platform: ${platform}`)
  }

  const isProduction = mode === 'production'
  const plugins = ['@lingui/babel-plugin-lingui-macro']

  if (platform === 'native') {
    plugins.push([
      'babel-plugin-react-compiler',
      {
        target: '19',
        customOptOutDirectives: [
          'use no memo',
          'use no forget',
          'worklet',
          'widget',
        ],
      },
    ])
    plugins.push(widgetsPlugin)
  } else {
    plugins.push(['babel-plugin-react-compiler', {target: '19'}])
  }

  plugins.push(
    '@expo/ui/babel-plugin',
    [sentryComponentAnnotate, sentryAnnotateOptions],
  )

  if (isProduction) {
    plugins.push('babel-plugin-transform-remove-console')
  }

  if (platform === 'web') {
    plugins.push([
      'react-native-worklets/plugin',
      {bundleMode: false, strictGlobal: true},
    ])
  }

  return plugins
}
