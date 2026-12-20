import assert from 'node:assert/strict'
import {
  chmod,
  mkdir,
  mkdtemp,
  realpath,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { doctor } from '../index.ts'

const OWNER_DIRECTORY_MODE = 0o700

type FixtureFile = { file: string; value: string }

async function write({ file, value }: FixtureFile) {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, value)
}

test('resolves each application and its peers from their declaring manifests', async t => {
  const temporary = await mkdtemp(path.join(tmpdir(), 'solid-doctor-'))
  const workspace = await realpath(temporary)
  t.after(() => rm(workspace, { recursive: true, force: true }))
  await writeFile(path.join(workspace, 'bun.lock'), '')
  const tooling = '@evertondgn/solid-tooling'
  for (const version of ['1.0.0', '2.0.0']) {
    const root = path.join(workspace, 'apps', version)
    const modules = path.join(root, 'node_modules')
    const file = path.join(root, 'package.json')
    await write({
      file,
      value: JSON.stringify({
        name: 'app',
        dependencies: {
          [tooling]: version,
          'missing-example': '1',
          'solid-js': '2'
        }
      })
    })
    const source = path.join(modules, tooling, 'package.json')
    await write({
      file: source,
      value: JSON.stringify({
        name: tooling,
        version,
        peerDependencies: {
          '@solidjs/web': '1.0.0',
          optional: '1',
          present: '1',
          damaged: '1'
        },
        peerDependenciesMeta: {
          optional: { optional: true },
          present: { optional: true },
          damaged: { optional: true }
        }
      })
    })
    for (const [name, installed] of Object.entries({
      'solid-js': '2.0.0',
      '@solidjs/web': '3.0.0'
    })) {
      await write({
        file: path.join(modules, name, 'package.json'),
        value: JSON.stringify({ name, version: installed })
      })
    }
    for (const name of ['@solidjs/web', 'present']) {
      await write({
        file: path.join(modules, tooling, 'node_modules', name, 'package.json'),
        value: JSON.stringify({ name, version: '4.0.0' })
      })
    }
    const damaged = path.join(
      modules,
      tooling,
      'node_modules',
      'damaged',
      'package.json'
    )
    await write({ file: damaged, value: '{' })
    const skills = path.join(modules, 'solid-js', 'skills')
    await mkdir(skills)
    await chmod(skills, 0)
    const report = await doctor({ root })
    await chmod(skills, OWNER_DIRECTORY_MODE)
    assert.ok(
      report.checks.some(
        item => item.file === skills && item.status === 'error'
      )
    )
    assert.ok(
      report.checks.some(
        item =>
          item.id === 'dependency-manifest' &&
          item.file === damaged &&
          item.source === source &&
          item.status === 'error'
      )
    )
    for (const name of ['@solidjs/web', 'present']) {
      assert.ok(
        report.checks.some(
          item =>
            item.package === name &&
            item.id === 'peer-version' &&
            item.observed === '4.0.0' &&
            item.status === 'error'
        )
      )
    }
    assert.equal(report.workspaceRoot, workspace)
    assert.equal(
      report.packages.find(item => item.package === tooling)?.version,
      version
    )
    assert.ok(
      report.checks.some(
        item =>
          item.id === 'dependency-unresolved' &&
          item.file === file &&
          item.package === 'missing-example'
      )
    )
    assert.ok(
      report.checks.some(
        item =>
          item.id === 'peer-version' &&
          item.source === source &&
          item.status === 'error'
      )
    )
    assert.ok(
      report.checks.some(
        item =>
          item.id === 'solid-family-version' &&
          item.status === 'error' &&
          item.file === path.join(workspace, 'package.json')
      )
    )
    assert.ok(
      report.checks.some(
        item =>
          item.id === 'skill-present' &&
          item.package === tooling &&
          item.status === 'error'
      )
    )
    assert.ok(
      report.checks.some(
        item => item.id === 'agents-block' && item.status === 'warning'
      )
    )
    assert.ok(report.checks.every(item => item.package !== 'optional'))
    assert.deepEqual(report.skills, [])
    assert.ok(report.checks.every(item => item.id !== 'icon-collection'))
  }
})

for (const { lockfile, overrides } of [
  { lockfile: 'package-lock.json', overrides: 'package.json' },
  { lockfile: 'pnpm-lock.yaml', overrides: 'pnpm-workspace.yaml' }
]) {
  test(`names the file that holds the overrides beside ${lockfile}`, async t => {
    const temporary = await mkdtemp(path.join(tmpdir(), 'solid-overrides-'))
    const workspace = await realpath(temporary)
    t.after(() => rm(workspace, { recursive: true, force: true }))
    const root = path.join(workspace, 'apps/web')
    for (const name of [lockfile, overrides]) {
      await write({ file: path.join(workspace, name), value: '' })
    }
    await write({
      file: path.join(root, 'package.json'),
      value: JSON.stringify({
        dependencies: { 'solid-js': '2.0.5', '@solidjs/web': '2.0.4' }
      })
    })
    for (const [name, version] of [
      ['solid-js', '2.0.5'],
      ['@solidjs/web', '2.0.4']
    ]) {
      await write({
        file: path.join(root, 'node_modules', name ?? '', 'package.json'),
        value: JSON.stringify({ name, version })
      })
    }
    const report = await doctor({ root })
    assert.equal(report.workspaceRoot, workspace)
    const misaligned = report.checks.filter(
      item => item.id === 'solid-family-version' && item.status === 'error'
    )
    assert.deepEqual(
      misaligned.map(item => item.file),
      [path.join(workspace, overrides)]
    )
  })
}

test('classifies optional features from the preset and application files', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'solid-features-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await write({
    file: path.join(root, 'package.json'),
    value: '{"name":"app"}'
  })
  await write({
    file: path.join(root, 'project.inlang/settings.json'),
    value: '{}'
  })
  await write({
    file: path.join(root, 'src/icon.ts'),
    value:
      "import { Logo } from 'icon:brand'\nimport { Moon } from 'icon:solar'"
  })
  const preset = {
    folders: ['brand'],
    tasks: ['check-project'],
    isI18nDisabled: true
  }
  await write({
    file: path.join(root, 'node_modules/@iconify/json/collections.json'),
    value: '{"mdi":{},"solar":{}}'
  })
  await write({
    file: path.join(root, 'node_modules/@iconify/json/json/mdi.json'),
    value: '{"icons":{"home":{}}}'
  })
  await write({
    file: path.join(root, 'src/more.ts'),
    value:
      "import Home from 'icon:mdi/home'\nimport Mystery from 'icon:unknown/mystery'\nimport Sun from 'icon:solar/sun'\nimport Star from 'icon:solar/star'"
  })
  const unreadable = path.join(root, 'src/unreadable.ts')
  await write({ file: unreadable, value: '' })
  await chmod(unreadable, 0)
  const report = await doctor({ root, preset })
  assert.ok(
    report.checks.some(
      item => item.file === unreadable && item.status === 'error'
    )
  )
  const warnings = report.checks.filter(item => item.id === 'icon-collection')
  assert.deepEqual(
    warnings.map(item => item.package),
    ['@iconify-json/solar']
  )
  assert.ok(report.checks.every(item => item.id !== 'i18n-dependency'))
  const unknown = await doctor({ root })
  assert.ok(unknown.checks.every(item => item.id !== 'icon-collection'))
  assert.ok(
    unknown.checks.some(
      item => item.id === 'i18n-dependency' && item.status === 'warning'
    )
  )
  await write({
    file: path.join(root, 'vite.config.ts'),
    value: 'export default defineSolidApp({i18nPlugin:true,"i18nPlugin":false})'
  })
  const disabled = await doctor({ root })
  assert.ok(disabled.checks.every(item => item.id !== 'i18n-dependency'))
})

test('uses the root to identify an unnamed application', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'solid-unnamed-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeFile(path.join(root, 'package.json'), '{"private":true}')
  const report = await doctor({ root })
  assert.equal(
    report.checks.find(check => check.id === 'agents-block')?.package,
    root
  )
})

test('identifies missing, malformed and unreadable application manifests', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'solid-manifest-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const file = path.join(root, 'package.json')
  for (const failure of ['ENOENT', 'SyntaxError', 'EACCES']) {
    if (failure === 'SyntaxError') await writeFile(file, '{')
    if (failure === 'EACCES') await chmod(file, 0)
    const { checks } = await doctor({ root })
    const check = checks.at(0)
    assert.ok(check)
    assert.equal(check.id, 'application-manifest')
    assert.equal(check.file, file)
    assert.ok(check.observed.includes(failure))
  }
})
