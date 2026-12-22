import fs from 'node:fs'

import * as babel from '@babel/core'
import {parentPort, workerData} from 'node:worker_threads'

import {
  appBabelPlugins,
  typescriptPreStripBabelOptions,
} from './shared.mjs'

const {mode, projectRoot} = workerData
const plugins = appBabelPlugins({mode, platform: 'native'})

function transform(filePath) {
  let code = fs.readFileSync(filePath, 'utf8')
  let map = undefined

  if (/\.tsx?$/.test(filePath)) {
    const stripped = babel.transformSync(code, {
      filename: filePath,
      cwd: projectRoot,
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
    cwd: projectRoot,
    babelrc: false,
    configFile: false,
    sourceMaps: true,
    inputSourceMap: map ?? false,
    parserOpts: {sourceType: 'module', plugins: ['jsx']},
    plugins,
  })
  if (!transformed?.code) {
    throw new Error(`Babel produced no output for ${filePath}`)
  }
  return {code: transformed.code, map: transformed.map ?? undefined}
}

parentPort.on('message', ({id, filePath}) => {
  try {
    parentPort.postMessage({id, result: transform(filePath)})
  } catch (error) {
    parentPort.postMessage({
      id,
      error: {
        message: error?.message ?? String(error),
        stack: error?.stack,
      },
    })
  }
})
