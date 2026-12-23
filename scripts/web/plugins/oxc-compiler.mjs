import {RollipopReactNativeTransformer} from '@rollipop/rolldown/experimental'

const SOURCE_FILE = /\.(?:[jt]sx?|[cm][jt]s)(?:$|\?)/
const NODE_MODULES = /[\\/]node_modules[\\/]|^\0rolldown\/runtime\.js$/

/**
 * Runs React Compiler through Rollipop's native Oxc transform after the
 * Lingui Babel pass. Rollipop's transformer supports JSX-preserving mode, so
 * Rolldown's own JSX lowering still runs afterward and Babel can handle the
 * remaining web-only plugins.
 */
export function createOxcCompilerPlugin() {
  const transformer = new RollipopReactNativeTransformer({
    swc: {
      react: {
        runtime: 'Preserve',
        compiler: {target: '19'},
      },
    },
  })

  return {
    name: 'web-oxc-compiler',
    enforce: 'pre',
    transform: {
      filter: {
        id: {
          include: SOURCE_FILE,
          exclude: NODE_MODULES,
        },
      },
      async handler(code, id) {
        const result = await transformer.transform(id, code)
        return {
          code: result.code,
          map: result.map ? JSON.parse(result.map) : undefined,
        }
      },
    },
  }
}
