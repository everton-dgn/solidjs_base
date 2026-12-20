import { execFile } from 'node:child_process'
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

import * as v from 'valibot'

type Json = Record<string, unknown>
type FileContent = { file: string; content: string }
type Application = {
  manifest: Json
  installed: Record<string, string>
  files?: Record<string, string>
}
type Run = { code: number; stdout: string; stderr: string }
type RunOptions = { args?: string[]; env?: Record<string, string> }

const CLI = path.resolve(import.meta.dirname, '../../index.ts')
const EXECUTABLE = 0o755
const INDENT = 2
const execute = promisify(execFile)
const failureSchema = v.object({
  code: v.number(),
  stdout: v.string(),
  stderr: v.string()
})
// Both stand-ins append their arguments to a log. The registry answers from a
// file, and the installer writes the versions that the manifest declares.
const REGISTRY = `#!/usr/bin/env node
const fs = require('node:fs')
fs.appendFileSync(process.env.SANDBOX + '/calls', 'npm ' + process.argv.slice(2).join(' ') + '\\n')
const manifests = JSON.parse(fs.readFileSync(process.env.SANDBOX + '/registry.json', 'utf8'))
const spec = process.argv[3]
if (!manifests[spec]) { console.error('E404'); process.exit(1) }
console.log(JSON.stringify(process.env.NPM_LIST ? [manifests[spec]] : manifests[spec]))
`
const INSTALLER = `#!/usr/bin/env node
const fs = require('node:fs')
const path = require('node:path')
fs.appendFileSync(process.env.SANDBOX + '/calls', 'vp ' + process.argv.slice(2).join(' ') + '\\n')
if (process.env.INSTALL_FAILS) process.exit(1)
if (process.env.PEERS_FAIL && !process.argv.includes('--legacy-peer-deps')) process.exit(1)
const { dependencies, devDependencies } = JSON.parse(fs.readFileSync('package.json', 'utf8'))
for (const [name, spec] of Object.entries({ ...dependencies, ...devDependencies })) {
  const dir = path.join('node_modules', name)
  fs.mkdirSync(dir, { recursive: true })
  const version = spec.slice(spec.lastIndexOf('@') + 1).replace(/^[~^]/, '')
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, version }))
}
`

async function write({ file, content }: FileContent): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, content)
}

export type Sandbox = {
  root: string
  read: (file: string) => Promise<string>
  write: (content: FileContent) => Promise<void>
  calls: () => Promise<string[]>
  publish: (manifests: Record<string, Json>) => Promise<void>
  run: (options?: RunOptions) => Promise<Run>
}

export async function createSandbox({
  manifest,
  installed,
  files = {}
}: Application): Promise<Sandbox> {
  const temporary = await mkdtemp(path.join(tmpdir(), 'solid-update-'))
  const sandbox = await realpath(temporary)
  const app = path.join(sandbox, 'app')
  const bin = path.join(sandbox, 'bin')
  await write({
    file: path.join(app, 'package.json'),
    content: `${JSON.stringify(manifest, null, INDENT)}\n`
  })
  for (const [file, content] of Object.entries(files)) {
    await write({ file: path.join(app, file), content })
  }
  for (const [name, version] of Object.entries(installed)) {
    await write({
      file: path.join(app, 'node_modules', name, 'package.json'),
      content: JSON.stringify({ name, version })
    })
  }
  for (const [name, content] of [
    ['npm', REGISTRY],
    ['vp', INSTALLER]
  ] as const) {
    const file = path.join(bin, name)
    await write({ file, content })
    await chmod(file, EXECUTABLE)
  }
  await write({ file: path.join(sandbox, 'calls'), content: '' })
  return {
    root: sandbox,
    read: file => readFile(path.join(app, file), 'utf8'),
    write: ({ file, content }) =>
      write({ file: path.join(app, file), content }),
    calls: async () => {
      const text = await readFile(path.join(sandbox, 'calls'), 'utf8')
      return text.split('\n').filter(Boolean)
    },
    publish: manifests =>
      writeFile(path.join(sandbox, 'registry.json'), JSON.stringify(manifests)),
    run: async ({ args = [], env = {} } = {}) => {
      const variables = {
        ...process.env,
        ...env,
        SANDBOX: sandbox,
        PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`
      }
      try {
        const output = await execute(
          process.execPath,
          [CLI, 'update-base', '--root', app, ...args],
          { env: variables }
        )
        return { code: 0, ...output }
      } catch (error) {
        return v.parse(failureSchema, error)
      }
    }
  }
}
