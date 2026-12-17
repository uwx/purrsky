const {withPodfile} = require('expo/config-plugins')

/*
 * Pins `onnxruntime-c` to a mirrored archive.
 *
 * `onnxruntime-react-native` depends on `onnxruntime-c`, whose trunk podspec
 * downloads from download.onnxruntime.ai. That host has served a
 * `*.azureedge.net` certificate (and 404s behind it) since late 2026, so
 * `pod install` fails with curl error 60 before anything compiles.
 *
 * `plugins/onnxruntime-c.podspec.json` is the trunk 1.24.3 podspec with only
 * `source` changed: it points at a mirror of the same archive and pins its
 * sha256. The version matches the installed onnxruntime-react-native. When
 * download.onnxruntime.ai serves the archives again, delete this plugin, the
 * podspec and the plugin entry in app.config.js.
 */
const MARKER = '# onnxruntime-c pod mirror'
const PODSPEC_PATH = '../plugins/onnxruntime-c.podspec.json'

/**
 * Inserts the pinned pod declaration after `use_expo_modules!` once.
 * @param {string} contents Podfile source
 * @returns {string}
 */
function addPodPin(contents) {
  if (contents.includes(MARKER)) {
    return contents
  }
  const hook = /^([ \t]*)use_expo_modules!/m
  const match = hook.exec(contents)
  if (!match) {
    throw Error(
      'withOnnxruntimePodMirror: Podfile has no use_expo_modules! hook; ' +
        'the Podfile format changed and this plugin no longer applies.',
    )
  }
  const indent = match[1] || '  '
  return contents.replace(
    hook,
    `${match[0]}\n${indent}${MARKER}\n` +
      `${indent}pod 'onnxruntime-c', :podspec => '${PODSPEC_PATH}'`,
  )
}

module.exports = function withOnnxruntimePodMirror(config) {
  return withPodfile(config, config => {
    config.modResults.contents = addPodPin(config.modResults.contents)
    return config
  })
}
module.exports.__testing = {addPodPin}
