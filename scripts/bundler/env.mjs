export function publicEnvDefines(env) {
  const defines = {}
  for (const [key, value] of Object.entries(env)) {
    if (key.startsWith('EXPO_PUBLIC_') && value !== undefined) {
      defines[`process.env.${key}`] = JSON.stringify(value)
    }
  }
  return defines
}
