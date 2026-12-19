import { createRequire } from 'node:module'

import type { Plugin } from 'vite-plus'

const PACKAGE_JSX = /[/\\]node_modules[/\\].+\.jsx$/u
const NOT_BARE = /^(?:[./\\\0]|[a-z][\d+.a-z-]*:)/iu

// WHY: the resolver of Vite 8.4 applies the customConditions of the tsconfig
// (oxc-project/oxc-resolver#1499), so the solid condition of the preset's
// tsconfig reaches the node project. Without the Solid plugin, that project
// cannot compile the JSX a package publishes under that condition, such as the
// router. Such an import takes the file that Node resolves from the importer,
// which leaves the solid condition out.
export function nodeJsxBuilds(): Plugin {
  return {
    name: 'solid-tooling:node-jsx-builds',
    enforce: 'pre',
    // oxlint-disable-next-line eslint/max-params -- Vite calls resolveId with the source, the importer and the options.
    async resolveId(source, importer, options) {
      if (!importer || NOT_BARE.test(source)) return null
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true
      })
      if (!resolved || !PACKAGE_JSX.test(resolved.id)) return resolved
      try {
        return createRequire(importer).resolve(source)
      } catch {
        // Node cannot resolve it either, so the error keeps naming Vite's file.
        return resolved
      }
    }
  }
}
