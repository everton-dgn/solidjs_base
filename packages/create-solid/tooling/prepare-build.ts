import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  lstatSync,
  mkdirSync,
  readlinkSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import path from 'node:path'
import process from 'node:process'

// process.argv starts with the Node executable and the path of this script.
const FIRST_ARGUMENT = 2
const OCTAL = 8

const [app, output] = process.argv.slice(FIRST_ARGUMENT)
assert.ok(
  app && output,
  'Pass the application folder and the file that receives the list'
)

// WHY: a cache hit restores the files of the build and keeps any other file
// that it finds, which would then go into the package.
for (const folder of ['dist', 'template']) {
  rmSync(folder, { recursive: true, force: true })
}

const appFiles = execFileSync('git', ['ls-files', '-z'], {
  cwd: app,
  encoding: 'utf8'
})
  .split('\0')
  .filter(Boolean)
  .map(file => {
    // WHY: the template copies the type and the mode that the file has on disk,
    // which can differ from the ones in the Git index.
    const source = path.join(app, file)
    const stats = lstatSync(source)
    const target = stats.isSymbolicLink() ? ` -> ${readlinkSync(source)}` : ''
    return `${stats.mode.toString(OCTAL)} ${file}${target}\n`
  })
mkdirSync(path.dirname(output), { recursive: true })
writeFileSync(output, appFiles.join(''))
