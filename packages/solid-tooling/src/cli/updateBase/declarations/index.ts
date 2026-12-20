import { readFile } from 'node:fs/promises'
import path from 'node:path'

import * as v from 'valibot'

import type { Change, Declaration, DeclarationFile } from '../types.ts'
import { UpdateError } from '../UpdateError/index.ts'

type Block = { file: string; text: string; block: string }
type Replacement = { text: string; changes: Change[] }

const PNPM_FILE = 'pnpm-workspace.yaml'
// A name and its version on one line, as package.json and the pnpm file write
// them. The title of a pnpm block must not take the first entry as its value.
const ENTRY =
  /(?<key>(?<quote>['"]?)(?<name>[^'"\s:]+)\k<quote>\s*:[^\S\n]*(?<open>['"]?))(?<value>[^'"\n#]*?)\k<open>(?=\s*(?:[,}#]|$))/gmu
const stringMap = v.record(v.string(), v.string())
const versionsSchema = v.optional(stringMap, {})
const anyMap = v.record(v.string(), v.unknown())
const overridesSchema = v.optional(anyMap, {})
const pnpmSchema = v.object({
  overrides: overridesSchema,
  patchedDependencies: versionsSchema
})
const manifestSchema = v.object({
  dependencies: versionsSchema,
  devDependencies: versionsSchema,
  optionalDependencies: versionsSchema,
  overrides: overridesSchema,
  resolutions: overridesSchema,
  patchedDependencies: versionsSchema,
  pnpm: v.optional(pnpmSchema, {}),
  workspaces: v.optional(v.unknown())
})

async function readOptional(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, 'utf8')
  } catch (error) {
    const isMissing =
      error instanceof Error && 'code' in error && error.code === 'ENOENT'
    if (isMissing) return undefined
    throw error
  }
}

function toDeclarations(versions: Record<string, unknown>): Declaration[] {
  return Object.entries(versions).map(([name, spec]) => ({
    name,
    spec: typeof spec === 'string' ? spec : undefined
  }))
}

// npm nests the overrides that apply below a package. They take the name that
// pnpm gives them, "parent>name".
function toOverrides(versions: Record<string, unknown>): Declaration[] {
  const overrides: Declaration[] = []
  for (const [name, spec] of Object.entries(versions)) {
    const nested = v.safeParse(anyMap, spec)
    if (!nested.success) {
      overrides.push(...toDeclarations({ [name]: spec }))
      continue
    }
    for (const child of toOverrides(nested.output)) {
      const isOwnVersion = child.name === '.'
      overrides.push({
        name: isOwnVersion ? name : `${name}>${child.name}`,
        spec: isOwnVersion ? undefined : child.spec
      })
    }
  }
  return overrides
}

// pnpm keeps the overrides and the patches of an application in plain blocks
// of one entry per line, which need no YAML parser.
function readBlock({ file, text, block }: Block): Declaration[] {
  const lines = text.split('\n')
  const start = lines.findIndex(line => line.startsWith(`${block}:`))
  if (start === -1) return []
  const value = (lines[start] ?? '').slice(block.length + 1)
  if (/^\s*\{\s*\}\s*$/u.test(value)) return []
  if (!/^\s*(?:#.*)?$/u.test(value)) {
    throw new UpdateError(
      `${file}: write ${block} with one entry per line, which is the form this command reads.`
    )
  }
  const rest = lines.slice(start + 1)
  const end = rest.findIndex(line => /^[^\s#]/u.test(line))
  const body = rest.slice(0, end === -1 ? undefined : end).join('\n')
  return [...body.matchAll(ENTRY)].map(({ groups }) => ({
    name: groups?.name ?? '',
    spec: groups?.value
  }))
}

export async function readManifest(file: string): Promise<DeclarationFile> {
  const text = await readFile(file, 'utf8')
  const manifest = v.safeParse(manifestSchema, JSON.parse(text))
  if (!manifest.success) {
    throw new UpdateError(
      `${file} has a dependency section this command cannot read.`
    )
  }
  const { output } = manifest
  return {
    file,
    text,
    dependencies: [
      ...toDeclarations(output.dependencies),
      ...toDeclarations(output.devDependencies),
      ...toDeclarations(output.optionalDependencies)
    ],
    overrides: [
      ...toOverrides(output.resolutions),
      ...toOverrides(output.pnpm.overrides),
      ...toOverrides(output.overrides)
    ],
    patches: Object.keys({
      ...output.pnpm.patchedDependencies,
      ...output.patchedDependencies
    }),
    isWorkspace: output.workspaces !== undefined
  }
}

export async function readPnpmFile(
  dir: string
): Promise<DeclarationFile | undefined> {
  const file = path.join(dir, PNPM_FILE)
  const text = await readOptional(file)
  if (text === undefined) return undefined
  const patches = readBlock({ file, text, block: 'patchedDependencies' })
  return {
    file,
    text,
    dependencies: [],
    overrides: readBlock({ file, text, block: 'overrides' }),
    patches: patches.map(({ name }) => name),
    isWorkspace: /^packages:/mu.test(text)
  }
}

// Only the version changes, so the file keeps its formatting. The same version
// of the same package changes in every section that repeats it.
export function replaceVersions({ text, changes }: Replacement): string {
  let output = ''
  let end = 0
  for (const { index, groups } of text.matchAll(ENTRY)) {
    const { name, key = '', value = '' } = groups ?? {}
    const change = changes.find(
      item => item.name === name && item.from === value
    )
    if (!change) continue
    output += `${text.slice(end, index)}${key}${change.to}`
    end = index + key.length + value.length
  }
  return output + text.slice(end)
}
