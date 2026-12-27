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
// tsrs leaves files out when the config only has references.
const shownConfigSchema = v.object({ files: v.optional(filesSchema, []) })
const exec = promisify(execFile)

function packageFile(name: string, file: string): string {
  return fileURLToPath(
    new URL(file, import.meta.resolve(`${name}/package.json`))
  )
}

// WHY: vp lint refuses a tsconfig with contentMappers and has no option for the
// flag that accepts them (voidzero-dev/vite-plus#3476). The classes are checked
// apart, by a config that takes the files and the options of the application
// and adds the mapper. The mapper goes by its path, because the application
// cannot resolve a dependency of this package under an isolated linker.
export async function checkCssModules(
  root: string | undefined
): Promise<number> {
  if (root === undefined) {
    throw new Error('css-modules-check takes the root of the application.')
  }
  const tsrs = packageFile('tsrs', 'bin/tsrs')
  const tsconfig = path.join(root, 'tsconfig.json')
  const shown = await exec(
    execPath,
    [tsrs, '--showConfig', '--project', tsconfig],
    { cwd: root, maxBuffer: MAX_CONFIG_BYTES }
  )
  const { files } = v.parse(shownConfigSchema, JSON.parse(shown.stdout))
  if (files.length === 0) {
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
      extends: tsconfig,
      compilerOptions: {
        noEmit: true,
        // Without these, the check writes over the build info of an
        // application that turns on incremental or composite.
        composite: false,
        incremental: false,
        tsBuildInfoFile: null
      },
      files: files.map(file => path.resolve(root, file)),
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
