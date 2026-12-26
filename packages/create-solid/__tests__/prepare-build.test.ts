import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { it } from 'node:test'

void it('empties the build folders and lists the versioned files with their modes', context => {
  const dir = mkdtempSync(path.join(tmpdir(), 'prepare-build-'))
  context.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const folder of ['dist', 'template']) {
    mkdirSync(path.join(dir, folder))
    writeFileSync(path.join(dir, folder, 'leftover.txt'), '')
  }
  execFileSync(
    process.execPath,
    [path.resolve('tooling/prepare-build.ts'), 'cache/files.txt'],
    { cwd: dir }
  )
  assert.equal(existsSync(path.join(dir, 'dist')), false)
  assert.equal(existsSync(path.join(dir, 'template')), false)
  const listed = readFileSync(path.join(dir, 'cache/files.txt'), 'utf8')
    .trimEnd()
    .split('\n')
  const versioned = execFileSync('git', ['ls-files'], {
    cwd: path.resolve('../../apps/boilerplate'),
    encoding: 'utf8'
  })
    .trimEnd()
    .split('\n')
  assert.deepEqual(
    listed.map(line => line.replace(/^\d{6} /u, '')),
    versioned
  )
  assert.ok(listed.includes('100644 package.json'))
})
