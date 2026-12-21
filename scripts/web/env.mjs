import {loadProjectEnv} from '@expo/env'

import {publicEnvDefines} from '../bundler/env.mjs'

const PUBLIC_ENV_PREFIX = 'EXPO_PUBLIC_'

export function loadWebEnv(projectRoot, mode) {
  loadProjectEnv(projectRoot, {mode, silent: true})

  const publicEnv = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (key.startsWith(PUBLIC_ENV_PREFIX) && value !== undefined) {
      publicEnv[key] = value
    }
  }

  const fallbackEnv = {
    ...publicEnv,
    NODE_ENV: mode,
    EXPO_OS: 'web',
    EXPO_SERVER: 'false',
    EXPO_BASE_URL: '/static',
  }

  const defines = {
    ...publicEnvDefines(process.env),
    __DEV__: mode === 'development' ? 'true' : 'false',
    'process.env.NODE_ENV': JSON.stringify(mode),
    'process.env.EXPO_OS': '"web"',
    'process.env.EXPO_SERVER': '"false"',
    'process.env.EXPO_BASE_URL': '"/static"',
    'process.env.LIVE_EVENTS_DEV_URL': 'undefined',
    'process.env.APP_CONFIG_DEV_URL': 'undefined',
    'process.env.JEST_WORKER_ID': 'undefined',
    'process.env': JSON.stringify(fallbackEnv),
  }

  return {publicEnv, defines}
}
