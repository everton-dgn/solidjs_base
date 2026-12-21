import assert from 'node:assert/strict'
import { chmod, rm } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { test, type TestContext } from 'node:test'

import { createSandbox, type Sandbox } from './fixtures.ts'

type Json = Record<string, unknown>
type Setup = {
  manifest?: Json
  files?: Record<string, string>
  installed?: Record<string, string>
}

const TOOLING = '@evertondgn/solid-tooling'
const RUNTIME = '@evertondgn/solid-runtime'
const ICONS = '@evertondgn/vite-plugin-solid-icons'
const CORE = 'npm:@voidzero-dev/vite-plus-core'
const OVERRIDES = {
  '@solidjs/compiler': '2.0.3',
  '@solidjs/signals': '2.0.4',
  vite: `${CORE}@8.3.0`,
  vitest: '5.1.0'
}
const MANIFEST = {
  name: 'app',
  files: ['dist'],
  dependencies: {
    [RUNTIME]: '^0.12.0',
    '@solidjs/web': '2.0.4',
    'solid-js': '2.0.4',
    valibot: '1.5.0'
  },
  devDependencies: {
    [TOOLING]: '^0.12.0',
    '@inlang/plugin-message-format': '4.6.2',
    '@playwright/test': '1.65.0',
    '@solidjs/diagnostics': '2.0.4',
    vite: `${CORE}@8.3.0`,
    'vite-plus': '1.10.0'
  },
  overrides: OVERRIDES
}
const INSTALLED = {
  [RUNTIME]: '0.12.0',
  [TOOLING]: '0.12.0',
  '@solidjs/web': '2.0.4',
  'solid-js': '2.0.4',
  valibot: '1.5.0',
  '@inlang/plugin-message-format': '4.6.2',
  '@playwright/test': '1.65.0',
  '@solidjs/diagnostics': '2.0.4',
  vite: '8.3.0',
  'vite-plus': '1.10.0'
}
const ALIGNED = {
  ...INSTALLED,
  [RUNTIME]: '0.13.0',
  [TOOLING]: '0.13.0',
  '@solidjs/web': '2.0.5',
  'solid-js': '2.0.5',
  '@inlang/plugin-message-format': '4.6.4',
  '@playwright/test': '1.66.1',
  '@solidjs/diagnostics': '2.0.5',
  vite: '8.4.0',
  'vite-plus': '1.11.0'
}
const UPDATED = {
  ...MANIFEST,
  dependencies: {
    [RUNTIME]: '0.13.0',
    '@solidjs/web': '2.0.5',
    'solid-js': '2.0.5',
    valibot: '1.5.0'
  },
  devDependencies: {
    [TOOLING]: '0.13.0',
    '@inlang/plugin-message-format': '4.6.4',
    '@playwright/test': '1.66.1',
    '@solidjs/diagnostics': '2.0.5',
    vite: `${CORE}@8.4.0`,
    'vite-plus': '1.11.0'
  },
  overrides: {
    '@solidjs/compiler': '2.0.4',
    '@solidjs/signals': '2.0.5',
    vite: `${CORE}@8.4.0`,
    vitest: '5.1.2'
  }
}
const TOOLING_RELEASE = {
  version: '0.13.0',
  engines: { node: '>=26.0.0' },
  dependencies: {
    '@playwright/test': '1.66.1',
    [ICONS]: '0.13.0',
    valibot: '1.6.0'
  },
  peerDependencies: { '@inlang/paraglide-js': '3.5.1', 'vite-plus': '1.11.0' },
  solidBase: {
    schema: 1,
    dependencies: { '@inlang/plugin-message-format': '4.6.4' },
    overrides: UPDATED.overrides
  }
}
const RUNTIME_RELEASE = {
  version: '0.13.0',
  engines: { node: '>=26.0.0' },
  dependencies: { '@mdream/js': '2.3.0' },
  peerDependencies: {
    '@solidjs/router': '2.0.1',
    '@solidjs/web': '2.0.5',
    'solid-js': '2.0.5'
  }
}

const INDENT = 2
const READ_ONLY = 0o444
const WRITABLE = 0o644
const ENVIRONMENTS: Record<string, string>[] = [{}, { NPM_LIST: '1' }]

function formatted(value: Json): string {
  return `${JSON.stringify(value, null, INDENT)}\n`
}

function pnpmFile(versions: Record<string, string>): string {
  const lines = Object.entries(versions).map(
    ([name, version]) => `  '${name}': '${version}'`
  )
  return `overrides:\n${lines.join('\n')}\nallowBuilds:\n  lefthook: false\n`
}

async function prepare(
  t: TestContext,
  { manifest = MANIFEST, files, installed = INSTALLED }: Setup = {}
): Promise<Sandbox> {
  const sandbox = await createSandbox({ manifest, installed, files })
  t.after(() => rm(sandbox.root, { recursive: true, force: true }))
  await sandbox.publish({
    [`${TOOLING}@latest`]: TOOLING_RELEASE,
    [`${TOOLING}@0.13.0`]: TOOLING_RELEASE,
    [`${RUNTIME}@0.13.0`]: RUNTIME_RELEASE
  })
  return sandbox
}

async function assertUntouched(sandbox: Sandbox, manifest: Json = MANIFEST) {
  assert.equal(await sandbox.read('package.json'), formatted(manifest))
  const calls = await sandbox.calls()
  assert.ok(calls.every(call => call.startsWith('npm view')))
}

test('moves the declared packages to the tested versions and installs them', async t => {
  for (const env of ENVIRONMENTS) {
    const sandbox = await prepare(t)
    const { code, stdout } = await sandbox.run({ env })
    assert.equal(code, 0, stdout)
    assert.equal(await sandbox.read('package.json'), formatted(UPDATED))
    const calls = await sandbox.calls()
    assert.equal(calls.at(-1), 'vp install --no-frozen-lockfile')
    assert.match(stdout, /solid-js {2}2\.0\.4 -> 2\.0\.5/u)
    assert.match(stdout, /solid-runtime\/CHANGELOG\.md/u)
    assert.match(stdout, /download its Chromium/u)
  }
})

test('keeps the formatting of the manifest', async t => {
  const sandbox = await prepare(t)
  const compact = formatted(MANIFEST).replace(
    /"files": \[[^\]]*\]/u,
    '"files": ["dist"]'
  )
  await sandbox.write({ file: 'package.json', content: compact })
  const { code } = await sandbox.run()
  assert.equal(code, 0)
  assert.match(await sandbox.read('package.json'), /"files": \["dist"\]/u)
})

test('a preview writes nothing and does not install', async t => {
  const sandbox = await prepare(t)
  const { code, stdout } = await sandbox.run({ args: ['--dry-run'] })
  assert.equal(code, 0)
  assert.match(stdout, /vite-plus {2}1\.10\.0 -> 1\.11\.0/u)
  await assertUntouched(sandbox)
})

test('runs again after an installation that failed', async t => {
  const sandbox = await prepare(t)
  const failed = await sandbox.run({ env: { INSTALL_FAILS: '1' } })
  assert.equal(failed.code, 1)
  assert.match(failed.stdout, /the installation does not/u)
  const again = await sandbox.run()
  assert.equal(again.code, 0, again.stdout)
  assert.match(again.stdout, /No declaration changes/u)
  const aligned = await sandbox.run()
  assert.equal(aligned.code, 0)
  assert.match(
    aligned.stdout,
    /already has the versions of Solid Base 0\.13\.0/u
  )
  const calls = await sandbox.calls()
  assert.deepEqual(
    calls.map(call => call.split(' ')[0]),
    ['npm', 'npm', 'vp', 'npm', 'npm', 'vp', 'npm', 'npm']
  )
})

// npm refuses to move several exact peers at once while its lockfile holds the
// old versions, so the first installation skips the peers.
test('installs twice with npm, where the second run checks the peers', async t => {
  const sandbox = await prepare(t, { files: { 'package-lock.json': '{}' } })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  const calls = await sandbox.calls()
  assert.deepEqual(
    calls.filter(call => call.startsWith('vp')),
    [
      'vp install --no-frozen-lockfile -- --legacy-peer-deps',
      'vp install --no-frozen-lockfile'
    ]
  )
})

test('follows the package manager that the manifest declares', async t => {
  for (const [packageManager, hasPeerCheck] of [
    ['npm@12.2.3', true],
    ['pnpm@11.3.0', false]
  ] as const) {
    const sandbox = await prepare(t, {
      manifest: { ...MANIFEST, packageManager },
      files: { 'package-lock.json': '{}' }
    })
    const { code, stdout } = await sandbox.run()
    assert.equal(code, 0, stdout)
    const calls = await sandbox.calls()
    assert.equal(
      calls.some(call => call.endsWith('--legacy-peer-deps')),
      hasPeerCheck,
      packageManager
    )
  }
})

test('does not check the peers after an npm installation that failed', async t => {
  const sandbox = await prepare(t, { files: { 'package-lock.json': '{}' } })
  const { code } = await sandbox.run({ env: { INSTALL_FAILS: '1' } })
  assert.equal(code, 1)
  const calls = await sandbox.calls()
  assert.equal(calls.filter(call => call.startsWith('vp')).length, 1)
})

test('keeps a range that accepts the installed tested version', async t => {
  const manifest = {
    ...UPDATED,
    dependencies: { ...UPDATED.dependencies, 'solid-js': '^2.0.5' }
  }
  const sandbox = await prepare(t, {
    manifest,
    installed: ALIGNED
  })
  const { code } = await sandbox.run()
  assert.equal(code, 0)
  await assertUntouched(sandbox, manifest)
})

test('updates the overrides that pnpm reads from its own file', async t => {
  const { overrides, ...manifest } = MANIFEST
  const sandbox = await prepare(t, {
    manifest,
    files: { 'pnpm-workspace.yaml': pnpmFile(overrides), 'pnpm-lock.yaml': '' }
  })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  assert.equal(
    await sandbox.read('pnpm-workspace.yaml'),
    pnpmFile(UPDATED.overrides)
  )
})

test('reads the overrides of every section that a package manager reads', async t => {
  const { overrides, ...manifest } = MANIFEST
  const { overrides: expected, ...updated } = UPDATED
  for (const wrap of [
    (versions: Json) => ({ pnpm: { overrides: versions } }),
    (versions: Json) => ({ resolutions: versions })
  ]) {
    const sandbox = await prepare(t, {
      manifest: { ...manifest, ...wrap(overrides) }
    })
    const { code, stdout } = await sandbox.run()
    assert.equal(code, 0, stdout)
    assert.equal(
      await sandbox.read('package.json'),
      formatted({ ...updated, ...wrap(expected) })
    )
  }
})

test('changes only the sections that the package managers read', async t => {
  const own = {
    scripts: { vitest: '5.1.0' },
    metadata: { 'solid-js': '2.0.4', overrides: { vitest: '5.1.0' } }
  }
  const sandbox = await prepare(t, {
    manifest: {
      ...MANIFEST,
      ...own,
      overrides: { ...OVERRIDES, vitest: { '.': '5.1.0', chai: '6.0.0' } }
    }
  })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  assert.equal(
    await sandbox.read('package.json'),
    formatted({
      ...UPDATED,
      ...own,
      overrides: {
        ...UPDATED.overrides,
        vitest: { '.': '5.1.2', chai: '6.0.0' }
      }
    })
  )
})

test('updates a version that the manifest writes with escapes', async t => {
  const sandbox = await prepare(t)
  const escaped = formatted(MANIFEST).replace(
    '"vitest": "5.1.0"',
    String.raw`"vitest": "5.1.\u0030"`
  )
  await sandbox.write({ file: 'package.json', content: escaped })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  assert.equal(await sandbox.read('package.json'), formatted(UPDATED))
})

test('accepts an override that refers to a dependency of the release', async t => {
  const overrides = { ...OVERRIDES, '@solidjs/web': '$@solidjs/web' }
  const sandbox = await prepare(t, { manifest: { ...MANIFEST, overrides } })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  assert.match(await sandbox.read('package.json'), /"\$@solidjs\/web"/u)
})

test('keeps a dependency equal to its override, as npm requires', async t => {
  const range = '^2.0.4'
  const sandbox = await prepare(t, {
    manifest: {
      ...UPDATED,
      dependencies: { ...UPDATED.dependencies, 'solid-js': range },
      overrides: { ...UPDATED.overrides, 'solid-js': range }
    },
    installed: ALIGNED
  })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  assert.equal(
    await sandbox.read('package.json'),
    formatted({
      ...UPDATED,
      dependencies: { ...UPDATED.dependencies, 'solid-js': '2.0.5' },
      overrides: { ...UPDATED.overrides, 'solid-js': '2.0.5' }
    })
  )
})

test('ignores a local package that has no version', async t => {
  const local = { '@acme/ui': 'file:../ui' }
  const sandbox = await prepare(t, {
    manifest: {
      ...MANIFEST,
      dependencies: { ...MANIFEST.dependencies, ...local }
    }
  })
  await sandbox.write({
    file: 'node_modules/@acme/ui/package.json',
    content: formatted({ name: '@acme/ui' })
  })
  const { code, stderr } = await sandbox.run({ args: ['--dry-run'] })
  assert.equal(code, 0, stderr)
})

test('stops at an override of another installation when the rest is aligned', async t => {
  const manifest = {
    ...UPDATED,
    overrides: { ...UPDATED.overrides, parent: { vitest: '5.1.0' } }
  }
  const sandbox = await prepare(t, { manifest, installed: ALIGNED })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 1)
  assert.match(stdout, /override parent>vitest applies to some installations/u)
  await assertUntouched(sandbox, manifest)
})

test('refuses to lower the icons plugin', async t => {
  const sandbox = await prepare(t, {
    manifest: {
      ...MANIFEST,
      devDependencies: { ...MANIFEST.devDependencies, [ICONS]: '0.14.0' }
    },
    installed: { ...INSTALLED, [ICONS]: '0.14.0' }
  })
  const { code, stderr } = await sandbox.run()
  assert.equal(code, 1)
  assert.match(stderr, /solid-icons 0\.14\.0 is installed, which is newer/u)
})

test('makes the missing changes after a file that it could not write', async t => {
  const { overrides, ...manifest } = MANIFEST
  const sandbox = await prepare(t, {
    manifest,
    files: { 'pnpm-workspace.yaml': pnpmFile(overrides) }
  })
  const file = path.join(sandbox.root, 'app/pnpm-workspace.yaml')
  await chmod(file, READ_ONLY)
  const failed = await sandbox.run()
  assert.equal(failed.code, 1)
  assert.match(failed.stderr, /Could not write .+pnpm-workspace\.yaml/u)
  assert.doesNotMatch(failed.stderr, /^\s+at /mu)
  await chmod(file, WRITABLE)
  const again = await sandbox.run()
  assert.equal(again.code, 0, again.stdout)
  assert.equal(
    await sandbox.read('pnpm-workspace.yaml'),
    pnpmFile(UPDATED.overrides)
  )
})

test('updates pnpm overrides whose names have no quotes', async t => {
  const { overrides, ...manifest } = MANIFEST
  const { vite, vitest } = overrides
  const sandbox = await prepare(t, {
    manifest,
    files: {
      'pnpm-workspace.yaml': `overrides:\n  vite: ${vite}\n  # vitest: 5.0.0\n\n  vitest: ${vitest} # pinned\n`
    }
  })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  assert.equal(
    await sandbox.read('pnpm-workspace.yaml'),
    `overrides:\n  vite: ${CORE}@8.4.0\n  # vitest: 5.0.0\n\n  vitest: 5.1.2 # pinned\n`
  )
})

test('updates a tag, an empty range and a package that two sections declare', async t => {
  const sandbox = await prepare(t, {
    manifest: {
      ...MANIFEST,
      dependencies: { ...MANIFEST.dependencies, '@solidjs/web': 'latest' },
      devDependencies: {
        ...MANIFEST.devDependencies,
        '@solidjs/diagnostics': '',
        'solid-js': '^2.0.0 <2.0.5'
      }
    }
  })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  assert.equal(
    await sandbox.read('package.json'),
    formatted({
      ...UPDATED,
      devDependencies: { ...UPDATED.devDependencies, 'solid-js': '2.0.5' }
    })
  )
})

test('reads a pnpm block with a comment and refuses the one it cannot read', async t => {
  const { overrides, ...manifest } = MANIFEST
  const commented = pnpmFile(overrides).replace(
    'overrides:',
    'overrides: # pins'
  )
  const sandbox = await prepare(t, {
    manifest,
    files: { 'pnpm-workspace.yaml': commented }
  })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 0, stdout)
  assert.match(
    await sandbox.read('pnpm-workspace.yaml'),
    /^overrides: # pins\n.*'@solidjs\/compiler': '2\.0\.4'/su
  )
  const inline = await prepare(t, {
    manifest,
    files: { 'pnpm-workspace.yaml': 'overrides: { vitest: 5.1.0 }\n' }
  })
  const refused = await inline.run()
  assert.equal(refused.code, 1)
  assert.match(refused.stderr, /write overrides with one entry per line/u)
  await assertUntouched(inline, manifest)
})

test('says that only the peer check failed when npm already installed the versions', async t => {
  const sandbox = await prepare(t, { files: { 'package-lock.json': '{}' } })
  const { code, stdout } = await sandbox.run({ env: { PEERS_FAIL: '1' } })
  assert.equal(code, 1)
  assert.match(stdout, /new versions are installed, but the last installation/u)
  assert.doesNotMatch(stdout, /the installation does not/u)
  const again = await sandbox.run()
  assert.match(again.stdout, /If the last installation failed, run vp install/u)
})

const BLOCKED: Record<string, Setup & { message: RegExp }> = {
  'a catalog declaration': {
    manifest: {
      ...MANIFEST,
      dependencies: { ...MANIFEST.dependencies, 'solid-js': 'catalog:' }
    },
    message: /solid-js is declared as catalog:/u
  },
  'the alias of another package': {
    manifest: {
      ...MANIFEST,
      dependencies: {
        ...MANIFEST.dependencies,
        'solid-js': 'npm:@vendor/solid@2.0.4'
      }
    },
    message: /solid-js is declared as npm:@vendor\/solid@2\.0\.4/u
  },
  'an override that refers to a package in another version': {
    manifest: {
      ...MANIFEST,
      overrides: { ...OVERRIDES, '@solidjs/compiler': '$solid-js' }
    },
    message: /@solidjs\/compiler is declared as \$solid-js/u
  },
  'a patch of a version the release does not install': {
    manifest: {
      ...MANIFEST,
      patchedDependencies: { '@mdream/js@2.2.0': 'patches/mdream.patch' }
    },
    message:
      /patch of @mdream\/js@2\.2\.0 does not apply to @mdream\/js 2\.3\.0/u
  },
  'a patch of a peer in the version that is installed': {
    manifest: {
      ...MANIFEST,
      patchedDependencies: { '@solidjs/web@2.0.4': 'patches/web.patch' }
    },
    message: /patch of @solidjs\/web@2\.0\.4 does not apply/u
  },
  'a patch of an overridden package': {
    manifest: {
      ...MANIFEST,
      patchedDependencies: { '@solidjs/signals@2.0.4': 'patches/signals.patch' }
    },
    message: /patch of @solidjs\/signals@2\.0\.4 does not apply/u
  },
  'a patch of the package behind an alias': {
    manifest: {
      ...MANIFEST,
      patchedDependencies: {
        '@voidzero-dev/vite-plus-core@8.3.0': 'patches/core.patch'
      }
    },
    message: /patch of @voidzero-dev\/vite-plus-core@8\.3\.0 does not apply/u
  },
  'a package from a relative folder': {
    manifest: {
      ...MANIFEST,
      devDependencies: {
        ...MANIFEST.devDependencies,
        [TOOLING]: '../solid-tooling'
      }
    },
    message: /solid-tooling is declared as \.\.\/solid-tooling/u
  },
  'a package from a GitHub shorthand': {
    manifest: {
      ...MANIFEST,
      dependencies: {
        ...MANIFEST.dependencies,
        'solid-js': 'vendor/solid#next'
      }
    },
    message: /solid-js is declared as vendor\/solid#next/u
  },
  'an override that selects a version': {
    manifest: { ...MANIFEST, overrides: { ...OVERRIDES, 'vitest@5': '5.1.0' } },
    message: /override vitest@5 applies to some installations of vitest/u
  },
  'an override below another package': {
    manifest: {
      ...MANIFEST,
      overrides: { ...OVERRIDES, parent: { vitest: '5.1.0' } }
    },
    message: /override parent>vitest applies to some installations of vitest/u
  },
  'a workspace': {
    manifest: { ...MANIFEST, workspaces: ['apps/*'] },
    message: /also apply to the other applications/u
  }
}
for (const [name, { message, manifest }] of Object.entries(BLOCKED)) {
  test(`writes nothing with ${name}`, async t => {
    const sandbox = await prepare(t, { manifest })
    const { code, stdout } = await sandbox.run()
    assert.equal(code, 1)
    assert.match(stdout, message)
    assert.match(stdout, /No file was changed/u)
    await assertUntouched(sandbox, manifest)
  })
}

test('writes nothing in an application installed by a folder above', async t => {
  const sandbox = await prepare(t)
  await sandbox.write({ file: '../pnpm-lock.yaml', content: '' })
  await sandbox.write({
    file: '../package.json',
    content: formatted({ overrides: OVERRIDES })
  })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 1)
  assert.match(stdout, /\.\.\/package\.json {2}vitest {2}5\.1\.0 -> 5\.1\.2/u)
  assert.match(stdout, /also apply to the other applications/u)
  await assertUntouched(sandbox)
})

test('writes nothing on a Node version the release does not support', async t => {
  const sandbox = await prepare(t)
  await sandbox.publish({
    [`${TOOLING}@latest`]: { ...TOOLING_RELEASE, engines: { node: '>=99' } },
    [`${RUNTIME}@0.13.0`]: RUNTIME_RELEASE
  })
  const { code, stdout } = await sandbox.run()
  assert.equal(code, 1)
  assert.ok(stdout.includes(`runs on ${process.versions.node}`))
  await assertUntouched(sandbox)
})

test('refuses a release it cannot read or that is older', async t => {
  const sandbox = await prepare(t)
  await sandbox.publish({
    [`${TOOLING}@0.14.0`]: {
      ...TOOLING_RELEASE,
      version: '0.14.0',
      solidBase: { schema: 2, dependencies: {}, overrides: {} }
    },
    [`${TOOLING}@0.12.1`]: TOOLING_RELEASE,
    [`${TOOLING}@0.12.2`]: {
      ...TOOLING_RELEASE,
      version: '0.12.2',
      solidBase: {
        ...TOOLING_RELEASE.solidBase,
        overrides: { vitest: '5.1.2"' }
      }
    },
    [`${RUNTIME}@0.12.2`]: { ...RUNTIME_RELEASE, version: '0.12.2' },
    [`${TOOLING}@0.11.0`]: { ...TOOLING_RELEASE, version: '0.11.0' },
    [`${RUNTIME}@0.11.0`]: { ...RUNTIME_RELEASE, version: '0.11.0' }
  })
  for (const [target, message] of [
    ['0.14.0', /does not list its tested versions/u],
    ['0.12.1', /solid-tooling@0\.12\.1 printed 0\.13\.0/u],
    ['0.12.2', /lists vitest at 5\.1\.2", which is not an exact version/u],
    ['0.11.0', /0\.12\.0 is installed, which is newer than 0\.11\.0/u],
    ['0.15.0', /Could not read @evertondgn\/solid-tooling@0\.15\.0/u],
    ['^0.13.0', /--to takes an exact version/u]
  ] as const) {
    const { code, stderr } = await sandbox.run({ args: ['--to', target] })
    assert.equal(code, 1, target)
    assert.match(stderr, message)
    assert.doesNotMatch(stderr, /^\s+at /mu)
  }
  await assertUntouched(sandbox)
})
