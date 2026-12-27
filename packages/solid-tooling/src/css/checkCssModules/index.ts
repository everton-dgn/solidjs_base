import { execFile, spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { execPath, stdout } from 'node:process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import * as v from 'valibot'

const CONFIG_FILE = 'node_modules/.cache/solid-tooling/css-modules.json'
const MAX_CONFIG_BYTES = 67_108_864

const filesSchema = v.array(v.string())
const optionsSchema = v.record(v.string(), v.unknown())
// tsrs leaves files out when the config only has references.
const shownConfigSchema = v.looseObject({
  files: v.optional(filesSchema, []),
  compilerOptions: v.optional(optionsSchema, {})
})
const exec = promisify(execFile)

function packageFile(name: string, file: string): string {
  return fileURLToPath(
    new URL(file, import.meta.resolve(`${name}/package.json`))
  )
}

function resolvePaths(root: string, value: unknown): unknown {
  if (typeof value === 'string') {
    return /^\.{1,2}(?:\/|$)/u.test(value) ? path.join(root, value) : value
  }
  if (Array.isArray(value)) return value.map(item => resolvePaths(root, item))
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, resolvePaths(root, item)])
  )
}

// WHY: --showConfig gives the files, the options and the references with every
// extends and ${configDir} resolved, and the paths relative to the application.
// A config of the cache folder that extends tsconfig.json would read
// ${configDir} as that folder and lose the references.
async function readConfig(root: string, tsrs: string) {
  const { stdout: shown } = await exec(
    execPath,
    [tsrs, '--showConfig', '--project', path.join(root, 'tsconfig.json')],
    { cwd: root, maxBuffer: MAX_CONFIG_BYTES }
  )
  return v.parse(shownConfigSchema, resolvePaths(root, JSON.parse(shown)))
}

// WHY: vp lint refuses a tsconfig with contentMappers and has no option for the
// flag that accepts them (voidzero-dev/vite-plus#3476). The classes are checked
// apart, by a config that repeats the one of the application and adds the
// mapper. The mapper goes by its path, because the application cannot resolve a
// dependency of this package under an isolated linker.
export async function checkCssModules(
  argument: string | undefined
): Promise<number> {
  if (argument === undefined) {
    throw new Error('css-modules-check takes the root of the application.')
  }
  const root = path.resolve(argument)
  const tsrs = packageFile('tsrs', 'bin/tsrs')
  const shown = await readConfig(root, tsrs)
  if (shown.files.length === 0) {
    stdout.write(
      'The class names of the CSS Modules were not checked: tsconfig.json has no files of its own.\n'
    )
    return 0
  }
  const mapper = packageFile('css-modules-content-mapper', 'package.json')
  const config = path.join(root, CONFIG_FILE)
  await mkdir(path.dirname(config), { recursive: true })
  await writeFile(
    config,
    JSON.stringify({
      ...shown,
      compilerOptions: {
        ...shown.compilerOptions,
        noEmit: true,
        // Without these, the check writes over the build info of an
        // application that turns on incremental or composite.
        composite: false,
        incremental: false,
        tsBuildInfoFile: null
      },
      include: [],
      contentMappers: [{ package: path.dirname(mapper) }]
    })
  )
  const check = spawn(
    execPath,
    [tsrs, '--project', config, '--runExternalCode'],
    { cwd: root, stdio: 'inherit' }
  )
  const { promise, resolve, reject } = Promise.withResolvers<number>()
  check.once('error', reject)
  check.once('close', code => resolve(code ?? 1))
  return promise
}
