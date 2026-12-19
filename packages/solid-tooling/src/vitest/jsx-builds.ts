import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { createIdResolver, type Plugin } from 'vite-plus'

type IdResolver = ReturnType<typeof createIdResolver>

const NOT_BARE = /^(?:[./\\\0]|[a-z][\d+.a-z-]*:)/iu
// The folder of the package that holds a file: the last node_modules folder
// of the path and the package name after it, with its scope.
const PACKAGE_FOLDER =
  /^(?<folder>.*[/\\]node_modules[/\\](?:@[^/\\]+[/\\])?[^/\\]+)[/\\]/u

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function hasSolidCondition(exports: unknown): boolean {
  return (
    isRecord(exports) &&
    Object.entries(exports).some(
      ([key, entry]) => key === 'solid' || hasSolidCondition(entry)
    )
  )
}

async function readsSolidCondition(folder: string): Promise<boolean> {
  try {
    const manifest: unknown = JSON.parse(
      await readFile(path.join(folder, 'package.json'), 'utf8')
    )
    return isRecord(manifest) && hasSolidCondition(manifest.exports)
  } catch {
    return false
  }
}

// WHY: the resolver of Vite 8.4 applies the customConditions of the tsconfig
// (oxc-project/oxc-resolver#1499), so the solid condition of the preset's
// tsconfig reaches the node project. Without the Solid plugin, that project
// cannot run the source a package publishes under that condition, such as the
// JSX of the router. An import of a package that declares the condition is
// resolved again without the tsconfig, as Vite 8.3 did, and that file is taken
// when it is in the same package, so an alias of the tsconfig paths stays.
export function nodeJsxBuilds(): Plugin {
  let resolveWithoutTsconfig: IdResolver | undefined
  const solidPackages = new Map<string, Promise<boolean>>()

  function declaresSolid(folder: string): Promise<boolean> {
    let known = solidPackages.get(folder)
    if (!known) {
      known = readsSolidCondition(folder)
      solidPackages.set(folder, known)
    }
    return known
  }

  return {
    name: 'solid-tooling:node-jsx-builds',
    enforce: 'pre',
    configResolved(config) {
      resolveWithoutTsconfig = createIdResolver(config, {
        tsconfigPaths: false
      })
    },
    // oxlint-disable-next-line eslint/max-params -- Vite calls resolveId with the source, the importer and the options.
    async resolveId(source, importer, options) {
      if (!importer || NOT_BARE.test(source)) return null
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true
      })
      const folder =
        resolved && PACKAGE_FOLDER.exec(resolved.id)?.groups?.folder
      if (!folder || !(await declaresSolid(folder))) return resolved
      const build = await resolveWithoutTsconfig?.(
        this.environment,
        source,
        importer
      )
      return build && PACKAGE_FOLDER.exec(build)?.groups?.folder === folder
        ? build
        : resolved
    }
  }
}
