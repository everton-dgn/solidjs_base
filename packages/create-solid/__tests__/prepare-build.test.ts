import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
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
import { it, type TestContext } from 'node:test'

const regularFile = 0o10_0644
const executableFile = 0o10_0755
const appFiles = ['bin/script.sh', 'docs/link.txt', 'text.txt']
const builtFiles = ['dist/index.mjs', 'template/package.json']

const createFolders = (context: TestContext) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'prepare-build-'))
  context.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const file of [...appFiles.map(name => `app/${name}`), ...builtFiles]) {
    const target = path.join(dir, file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, '')
    chmodSync(target, '644')
  }
  return dir
}

const prepareBuild = (dir: string) =>
  spawnSync(
    process.execPath,
    [path.resolve('tooling/prepare-build.ts'), 'app', 'cache/app-files.json'],
    { cwd: dir }
  )

void it('empties the build folders and lists the versioned files as they are on disk', context => {
  const dir = createFolders(context)
  const app = path.join(dir, 'app')
  execFileSync('git', ['init', '--quiet'], { cwd: app })
  execFileSync('git', ['add', '.'], { cwd: app })
  writeFileSync(path.join(app, 'untracked.txt'), '')
  chmodSync(path.join(app, 'bin/script.sh'), '755')
  rmSync(path.join(app, 'docs/link.txt'))
  symlinkSync('../text.txt', path.join(app, 'docs/link.txt'))

  assert.equal(prepareBuild(dir).status, 0)
  assert.equal(existsSync(path.join(dir, 'dist')), false)
  assert.equal(existsSync(path.join(dir, 'template')), false)
  assert.equal(
    readFileSync(path.join(dir, 'cache/app-files.json'), 'utf8'),
    JSON.stringify([
      { file: 'bin/script.sh', mode: executableFile },
      { file: 'docs/link.txt', target: '../text.txt' },
      { file: 'text.txt', mode: regularFile }
    ])
  )
})

void it('keeps the previous build when the list of files fails', context => {
  const dir = createFolders(context)

  assert.notEqual(prepareBuild(dir).status, 0)
  for (const file of builtFiles) {
    assert.equal(existsSync(path.join(dir, file)), true, file)
  }
})
