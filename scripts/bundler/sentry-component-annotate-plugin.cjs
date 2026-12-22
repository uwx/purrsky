const sentryAnnotateModule = require('@sentry/bundler-plugins/babel-plugin')
const sentryAnnotate = sentryAnnotateModule.default ?? sentryAnnotateModule

/**
 * Babel 8 renamed the JSX node helpers from `jSXAttribute`/`jSXIdentifier` to
 * `jsxAttribute`/`jsxIdentifier`; @sentry/bundler-plugins still calls the old
 * names. Give the plugin a view of `types` with both spellings.
 */
module.exports = function sentryComponentAnnotate({types}) {
  if (types.jSXAttribute) {
    return sentryAnnotate({types})
  }
  const compatTypes = Object.create(types)
  compatTypes.jSXAttribute = types.jsxAttribute
  compatTypes.jSXIdentifier = types.jsxIdentifier
  return sentryAnnotate({types: compatTypes})
}
