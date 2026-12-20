import { readFile } from 'node:fs/promises'
import path from 'node:path'

import * as v from 'valibot'

import { hasFile } from '../../hasFile/index.ts'

const managerSchema = v.object({ name: v.string() })
const enginesSchema = v.object({ packageManager: v.optional(managerSchema) })
const manifestSchema = v.object({
  packageManager: v.optional(v.string()),
  devEngines: v.optional(enginesSchema)
})
// Vite+ looks for these before the lockfile of npm.
const OTHER_MANAGERS = ['pnpm-workspace.yaml', 'pnpm-lock.yaml', 'yarn.lock']

// Whether vp install runs npm, in the order in which Vite+ decides it: a name
// in package.json comes before every lockfile.
export async function usesNpm(root: string): Promise<boolean> {
  const text = await readFile(path.join(root, 'package.json'), 'utf8')
  const manifest = v.safeParse(manifestSchema, JSON.parse(text))
  const { packageManager, devEngines } = manifest.success ? manifest.output : {}
  const declared = packageManager ?? devEngines?.packageManager?.name
  if (declared !== undefined) return /^npm(?:@|$)/u.test(declared)
  for (const name of OTHER_MANAGERS) {
    if (await hasFile(path.join(root, name))) return false
  }
  return hasFile(path.join(root, 'package-lock.json'))
}
