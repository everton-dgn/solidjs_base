import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { createIdResolver, type Plugin } from 'vite-plus'

type IdResolver = ReturnType<typeof createIdResolver>
type OwnerPackage = { folder: string; solidTargets: string[] }
type OwnedFile = { owner: OwnerPackage; file: string }

const NOT_BARE = /^(?:[./\\\0]|[a-z][\d+.a-z-]*:)/iu

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

// The files, or the patterns of files, that exports gives only under the solid
// condition.
function solidTargets(entry: unknown, isSolid = false): string[] {
  if (typeof entry === 'string') return isSolid ? [entry] : []
  if (!isRecord(entry)) return []
  return Object.entries(entry).flatMap(([key, value]) =>
    solidTargets(value, isSolid || key === 'solid')
  )
}

function isSolidFile({ owner, file }: OwnedFile): boolean {
  const relative = `./${path.relative(owner.folder, file).split(path.sep).join('/')}`
  return owner.solidTargets.some(target => {
    const [start = '', end] = target.split('*')
    return end === undefined
      ? relative === target
      : relative.startsWith(start) && relative.endsWith(end)
  })
}

async function readManifest(folder: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path.join(folder, 'package.json'), 'utf8'))
  } catch {
    return undefined
  }
}

// WHY: the resolver of Vite 8.4 applies the customConditions of the tsconfig
// (oxc-project/oxc-resolver#1499), so the solid condition of the preset's
// tsconfig reaches the node project. Without the Solid plugin, that project
// cannot run the source a package publishes under that condition, such as the
// JSX of the router. An import that gets such a file is resolved again without
// the tsconfig, as Vite 8.3 did, and the new file is taken when it is in the
// same package, so an alias of the tsconfig paths into another package stays.
export function nodeJsxBuilds(): Plugin {
  let resolveWithoutTsconfig: IdResolver | undefined
  const owners = new Map<string, OwnerPackage | undefined>()

  // The package of a folder is the closest one whose package.json has exports,
  // which skips a package.json inside the build folder. It finds a linked
  // workspace package outside node_modules too.
  async function ownerOf(folder: string): Promise<OwnerPackage | undefined> {
    if (owners.has(folder)) return owners.get(folder)
    const manifest = await readManifest(folder)
    const parent = path.dirname(folder)
    let owner: OwnerPackage | undefined
    if (isRecord(manifest) && manifest.exports !== undefined) {
      owner = { folder, solidTargets: solidTargets(manifest.exports) }
    } else if (parent !== folder) {
      owner = await ownerOf(parent)
    }
    owners.set(folder, owner)
    return owner
  }

  async function ownerOfFile(id: string): Promise<OwnedFile | undefined> {
    const [file = ''] = id.split('?')
    if (!path.isAbsolute(file)) return undefined
    const owner = await ownerOf(path.dirname(file))
    return owner && { owner, file }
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
      const owned = resolved && (await ownerOfFile(resolved.id))
      if (!owned || !isSolidFile(owned)) return resolved
      let build: string | undefined
      try {
        build = await resolveWithoutTsconfig?.(
          this.environment,
          source,
          importer
        )
      } catch {
        // A subpath exported only under the solid condition has no build.
        return resolved
      }
      const builtBy = build ? await ownerOfFile(build) : undefined
      return build && builtBy?.owner.folder === owned.owner.folder
        ? build
        : resolved
    }
  }
}
