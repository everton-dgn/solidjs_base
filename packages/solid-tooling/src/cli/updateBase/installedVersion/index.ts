import { readFile } from 'node:fs/promises'
import path from 'node:path'

import * as v from 'valibot'

type InstalledPackage = { root: string; name: string }

const installedSchema = v.object({ version: v.optional(v.string()) })

// The version of the copy that the application itself loads, or undefined
// without a copy or in a local package without a version.
export async function installedVersion({
  root,
  name
}: InstalledPackage): Promise<string | undefined> {
  for (let dir = root; ; dir = path.dirname(dir)) {
    const file = path.join(dir, 'node_modules', name, 'package.json')
    try {
      return v.parse(installedSchema, JSON.parse(await readFile(file, 'utf8')))
        .version
    } catch (error) {
      const isMissing =
        error instanceof Error && 'code' in error && error.code === 'ENOENT'
      if (!isMissing) throw error
    }
    if (path.dirname(dir) === dir) return undefined
  }
}
