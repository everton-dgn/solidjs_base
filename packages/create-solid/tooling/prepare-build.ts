import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

// process.argv starts with the Node executable and the path of this script.
const FIRST_ARGUMENT = 2

const [output] = process.argv.slice(FIRST_ARGUMENT)
assert.ok(output, 'Pass the file that receives the list')

// WHY: a cache hit restores the files of the build and keeps any other file
// that it finds, which would then go into the package.
for (const folder of ['dist', 'template']) {
  rmSync(folder, { recursive: true, force: true })
}

const appFiles = execFileSync(
  'git',
  ['ls-files', '--format=%(objectmode) %(path)'],
  {
    cwd: path.resolve(import.meta.dirname, '../../../apps/boilerplate'),
    encoding: 'utf8'
  }
)
mkdirSync(path.dirname(output), { recursive: true })
writeFileSync(output, appFiles)
