import path from 'node:path'

import { hasFile } from '../hasFile/index.ts'

const LOCKFILES = ['bun.lock', 'pnpm-lock.yaml', 'package-lock.json']

// The nearest lockfile marks the installation root, whose manifest holds the
// overrides that align versions.
export async function findInstallRoot(root: string): Promise<string> {
  for (let dir = root; ; dir = path.dirname(dir)) {
    for (const name of LOCKFILES) {
      if (await hasFile(path.join(dir, name))) return dir
    }
    if (path.dirname(dir) === dir) return root
  }
}
