type CompatProcess = {
  env: Record<string, string | undefined>
  nextTick?: (callback: (...args: unknown[]) => void, ...args: unknown[]) => void
}

const g = globalThis as unknown as {
  global?: typeof globalThis
  process?: CompatProcess
}

g.global ??= globalThis

g.process ??= {
  env: {
    NODE_ENV: __DEV__ ? 'development' : 'production',
    EXPO_OS: 'web',
  },
  nextTick(callback, ...args) {
    queueMicrotask(() => callback(...args))
  },
}

export {}
