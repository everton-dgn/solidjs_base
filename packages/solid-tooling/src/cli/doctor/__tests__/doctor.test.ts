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
        dependencies: { 'solid-js': '2.0.5', '@solidjs/web': '2.0.4' },
        devDependencies: { '@solidjs/vite-plugin': '3.0.1' }
      })
    })
    for (const installed of [
      { name: 'solid-js', version: '2.0.5' },
      { name: '@solidjs/web', version: '2.0.4' },
      { name: '@solidjs/compiler', version: '2.0.3' },
      {
        name: '@solidjs/vite-plugin',
        version: '3.0.1',
        dependencies: { '@solidjs/compiler': '2.0.4' }
      }
    ]) {
      await write({
        file: path.join(root, 'node_modules', installed.name, 'package.json'),
        value: JSON.stringify(installed)
      })
    }
    const report = await doctor({ root })
    assert.equal(report.workspaceRoot, workspace)
    const misaligned = report.checks.filter(
      item =>
        ['solid-family-version', 'compiler-version'].includes(item.id) &&
        item.status === 'error'
    )
    assert.deepEqual(
      new Set(misaligned.map(item => item.id)),
      new Set(['solid-family-version', 'compiler-version'])
    )
    assert.deepEqual(
      new Set(misaligned.map(item => item.file)),
      new Set([path.join(workspace, overrides)])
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
    value: '{"mdi":{},"solar":{},"ph":{},"tabler":{},"lucide":{}}'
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
  await write({
    file: path.join(root, 'src/indirect.ts'),
    value:
      "export { default } from 'icon:ph/house'\nexport const load = () => import('icon:tabler/home')"
  })
  await write({
    file: path.join(root, 'src/server.mts'),
    value: "import Server from 'icon:lucide/server'"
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
    new Set(warnings.map(item => item.package)),
    new Set([
      '@iconify-json/lucide',
      '@iconify-json/ph',
      '@iconify-json/solar',
      '@iconify-json/tabler'
    ])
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

test('goes on after a package without a manifest, a runtime without its entry and two routers', async t => {
  const temporary = await mkdtemp(path.join(tmpdir(), 'solid-doctor-'))
  const root = await realpath(temporary)
  t.after(() => rm(root, { recursive: true, force: true }))
  const runtime = '@evertondgn/solid-runtime'
  const router = '@solidjs/router'
  const modules = path.join(root, 'node_modules')
  await writeFile(path.join(root, 'bun.lock'), '')
  await mkdir(path.join(modules, 'solid-js'), { recursive: true })
  await write({
    file: path.join(root, 'package.json'),
    value: JSON.stringify({
      name: 'app',
      dependencies: { 'solid-js': '2', [router]: '2', [runtime]: '1' }
    })
  })
  await write({
    file: path.join(modules, runtime, 'package.json'),
    value: JSON.stringify({
      name: runtime,
      version: '1.0.0',
      exports: { './theme': './theme.ts' },
      peerDependencies: { [router]: '2.0.1' }
    })
  })
  for (const [folder, version] of [
    [modules, '2.0.0'],
    [path.join(modules, runtime, 'node_modules'), '2.0.1']
  ] as const) {
    await write({
      file: path.join(folder, router, 'package.json'),
      value: JSON.stringify({ name: router, version })
    })
  }

  const report = await doctor({ root })

  assert.ok(
    report.checks.some(
      item => item.id === 'dependency-manifest' && item.package === 'solid-js'
    )
  )
  assert.equal(
    report.packages.find(item => item.package === runtime)?.version,
    '1.0.0'
  )
  const routers = report.checks.filter(
    item => item.package === router && item.id === 'solid-family-version'
  )
  assert.deepEqual(routers.map(item => item.status).toSorted(), ['error', 'ok'])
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
