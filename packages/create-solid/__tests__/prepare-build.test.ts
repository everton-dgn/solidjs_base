import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { it } from 'node:test'

const regular = 0o644
const executable = 0o755

void it('empties the build folders and lists the versioned files as they are on disk', context => {
  const dir = mkdtempSync(path.join(tmpdir(), 'prepare-build-'))
  context.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const folder of ['app', 'dist', 'template']) {
    mkdirSync(path.join(dir, folder))
    for (const name of ['link.txt', 'script.sh', 'text.txt']) {
      const file = path.join(dir, folder, name)
      writeFileSync(file, '')
      chmodSync(file, regular)
    }
  }
  const app = path.join(dir, 'app')
  execFileSync('git', ['init', '--quiet'], { cwd: app })
  execFileSync('git', ['add', '.'], { cwd: app })
  writeFileSync(path.join(app, 'untracked.txt'), '')
  chmodSync(path.join(app, 'script.sh'), executable)
  rmSync(path.join(app, 'link.txt'))
  symlinkSync('text.txt', path.join(app, 'link.txt'))

  execFileSync(
    process.execPath,
    [path.resolve('tooling/prepare-build.ts'), 'app', 'cache/files.txt'],
    { cwd: dir }
  )

  assert.equal(existsSync(path.join(dir, 'dist')), false)
  assert.equal(existsSync(path.join(dir, 'template')), false)
  // The permission bits of a symbolic link depend on the system.
  assert.match(
    readFileSync(path.join(dir, 'cache/files.txt'), 'utf8'),
    /^120\d{3} link\.txt -> text\.txt\n100755 script\.sh\n100644 text\.txt\n$/u
  )
})
