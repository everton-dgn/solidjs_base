import { readFile } from 'node:fs/promises'
import path from 'node:path'

import * as v from 'valibot'

import { jsonStrings } from '../jsonStrings/index.ts'
import type { Change, Declaration, DeclarationFile } from '../types.ts'
import { UpdateError } from '../UpdateError/index.ts'

type Block = { file: string; text: string; block: string }
type Replacement = { text: string; changes: Change[] }

const PNPM_FILE = 'pnpm-workspace.yaml'
const DEPENDENCY_SECTIONS = new Set([
  'dependencies',
  'devDependencies',
  'optionalDependencies'
])
const OVERRIDE_SECTIONS = new Set(['overrides', 'resolutions'])
const PATCHES = 'patchedDependencies'
// A name and its value on one line of the pnpm file, and a comment after them.
const ENTRY =
  /^\s+(?<quote>['"]?)(?<name>[^'"\s:]+)\k<quote>:\s+(?<mark>['"]?)(?<value>[^'"]+?)\k<mark>(?:\s+#.*)?\s*$/du
const manifestSchema = v.object({ workspaces: v.optional(v.unknown()) })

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

function unreadableBlock({ file, block }: Omit<Block, 'text'>): UpdateError {
  return new UpdateError(
    `${file}: write ${block} with one entry per line, which is the form this command reads.`
  )
}

// pnpm keeps the overrides and the patches of an application in plain blocks
// of one entry per line, which need no YAML parser.
function readBlock({ file, text, block }: Block): Declaration[] {
  const declarations: Declaration[] = []
  let isInside = false
  let offset = 0
  for (const line of text.split('\n')) {
    const lineStart = offset
    offset += line.length + 1
    if (/^\s*(?:#|$)/u.test(line)) continue
    if (/^\S/u.test(line)) {
      isInside = line.startsWith(`${block}:`)
      const value = isInside ? line.slice(block.length + 1) : ''
      if (/^\s*(?:#.*)?$/u.test(value)) continue
      if (!/^\s*\{\s*\}\s*(?:#.*)?$/u.test(value)) {
        throw unreadableBlock({ file, block })
      }
      isInside = false
      continue
    }
    if (!isInside) continue
    const entry = ENTRY.exec(line)
    const place = entry?.indices?.groups?.value
    if (!entry?.groups || !place) throw unreadableBlock({ file, block })
    const { name = '', value = '' } = entry.groups
    const [start, end] = place
    declarations.push({
      name,
      spec: value,
      start: lineStart + start,
      end: lineStart + end
    })
  }
  return declarations
}

export async function readManifest(file: string): Promise<DeclarationFile> {
  const text = await readFile(file, 'utf8')
  const { workspaces } = v.parse(manifestSchema, JSON.parse(text))
  const dependencies: Declaration[] = []
  const overrides: Declaration[] = []
  const patches: string[] = []
  for (const { keys, value, start, end } of jsonStrings(text)) {
    const [section = '', ...names] = keys[0] === 'pnpm' ? keys.slice(1) : keys
    // npm nests the overrides that apply below a package, with "." for the
    // version of the package itself. They take the names that pnpm gives them.
    const name = names.filter(key => key !== '.').join('>')
    const declaration = { name, spec: value, start, end }
    if (DEPENDENCY_SECTIONS.has(section)) dependencies.push(declaration)
    else if (OVERRIDE_SECTIONS.has(section)) overrides.push(declaration)
    else if (section === PATCHES) patches.push(name)
  }
  return {
    file,
    text,
    dependencies,
    overrides,
    patches,
    isWorkspace: workspaces !== undefined
  }
}

export async function readPnpmFile(
  dir: string
): Promise<DeclarationFile | undefined> {
  const file = path.join(dir, PNPM_FILE)
  const text = await readOptional(file)
  if (text === undefined) return undefined
  const patches = readBlock({ file, text, block: PATCHES })
  return {
    file,
    text,
    dependencies: [],
    overrides: readBlock({ file, text, block: 'overrides' }),
    patches: patches.map(({ name }) => name),
    isWorkspace: /^packages:/mu.test(text)
  }
}

// Only the version changes, so the file keeps its formatting.
export function replaceVersions({ text, changes }: Replacement): string {
  let output = ''
  let copied = 0
  for (const { start, end, to } of changes.toSorted(
    (first, second) => first.start - second.start
  )) {
    output += `${text.slice(copied, start)}${to}`
    copied = end
  }
  return output + text.slice(copied)
}
