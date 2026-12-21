/* oxlint-disable node/no-sync -- The test builds the application step by step and waits for the real CLIs. */
import assert from 'node:assert/strict'
import { type SpawnSyncReturns, spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { env } from 'node:process'
import { test } from 'node:test'

import * as v from 'valibot'

type Command = { file: string; args: string[]; cwd: string }
type Expected = { filename: string; code: string }
type Diagnostic = v.InferOutput<typeof diagnosticSchema>
type Installation = { app: string; tarballs: Tarballs }
type Tarballs = { tooling: string; icons: string }
type PackRequest = { directory: string; packageRoot: string }
type ErrorQuery = { diagnostics: Diagnostic[]; expected: Expected }
type CommitMessage = { app: string; message: string }

const PACKAGE_ROOT = path.resolve(import.meta.dirname, '../../..')
const WORKSPACE_ROOT = path.resolve(PACKAGE_ROOT, '../..')
const FIXTURE = path.join(WORKSPACE_ROOT, 'fixtures/consumer')
const VP = path.join(WORKSPACE_ROOT, 'node_modules/.bin/vp')
const PACKAGE_NAME = '@evertondgn/solid-tooling'
const ICONS_NAME = '@evertondgn/vite-plugin-solid-icons'
const ICONS_ROOT = path.join(WORKSPACE_ROOT, 'packages/vite-plugin-solid-icons')
const COMMAND_TIMEOUT = 120_000
// Vitest loads these files by path, and nothing imports them.
const SETUP_FILES = './dist/vitest-setup/'
// These protocols only resolve inside the workspace; in a published package
// the application install would fail.
const WORKSPACE_PROTOCOLS = ['catalog:', 'workspace:']
const SHARED_VERSIONS = ['vite', 'vite-plus']
const EXPECTED: Expected[] = [
  { filename: 'src/helpers/export-list.ts', code: 'project(no-export-list)' },
  {
    filename: 'src/helpers/dynamic-solid.ts',
    code: 'backend(static-solid-imports)'
  },
  { filename: 'src/helpers/layer.ts', code: 'architecture(layer-imports)' },
  { filename: 'src/helpers/type-error.ts', code: 'typescript(TS2322)' },
  {
    filename: 'src/components/atoms/greeting.tsx',
    code: 'solid(no-destructure)'
  }
]
// vite.config.ts imports the preset: with no diagnostics, the package
// declarations resolved in the application.
const CLEAN_FILES = ['src/helpers/clean.ts', 'vite.config.ts']
// The `!` header needs the parser preset of config-conventional, which only the
// package installs.
const ACCEPTED_MESSAGE = 'feat(tooling)!: drop the old preset'
const REJECTED_MESSAGE = 'fix: Add the preset.'
const SHARED_HOOKS = ['commit-msg', 'pre-commit', 'pre-push']

const versionsSchema = v.optional(v.record(v.string(), v.string()), {})
const manifestSchema = v.object({
  version: v.optional(v.string()),
  dependencies: versionsSchema,
  optionalDependencies: versionsSchema,
  overrides: versionsSchema,
  devDependencies: versionsSchema,
  peerDependencies: versionsSchema,
  catalog: versionsSchema,
  engines: v.optional(v.unknown()),
  devEngines: v.optional(v.unknown())
})
const diagnosticSchema = v.object({
  filename: v.string(),
  code: v.optional(v.string(), ''),
  severity: v.string()
})
const reportSchema = v.object({ diagnostics: v.array(diagnosticSchema) })
const exportTargetSchema = v.union([
  v.string(),
  v.object({ types: v.string() })
])
const exportsSchema = v.object({
  exports: v.record(v.string(), exportTargetSchema)
})
const hooksSchema = v.record(v.string(), v.unknown())

function run({ file, args, cwd }: Command): string {
  const result = spawnSync(file, args, {
    cwd,
    encoding: 'utf8',
    timeout: COMMAND_TIMEOUT
  })
  assert.equal(
    result.status,
    0,
    `${file} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`
  )
  return result.stdout
}

function readManifest(source: string): v.InferOutput<typeof manifestSchema> {
  return v.parse(manifestSchema, JSON.parse(source))
}

function packOne({ directory, packageRoot }: PackRequest): string {
  const destination = path.join(directory, path.basename(packageRoot))
  run({
    file: VP,
    args: ['pm', 'pack', '--pack-destination', destination],
    cwd: packageRoot
  })
  const tarball = readdirSync(destination).find(name => name.endsWith('.tgz'))
  assert.ok(tarball, 'vp pm pack did not produce the tarball.')
  return path.join(destination, tarball)
}

// The packed tooling pins the version of the icons plugin of this tree, which
// npm may not have yet or may hold with other code, so the application
// installs the one of this tree.
function pack(directory: string): Tarballs {
  return {
    tooling: packOne({ directory, packageRoot: PACKAGE_ROOT }),
    icons: packOne({ directory, packageRoot: ICONS_ROOT })
  }
}

function readPacked(tarball: string): v.InferOutput<typeof manifestSchema> {
  return readManifest(
    run({
      file: 'tar',
      args: ['-xzOf', tarball, 'package/package.json'],
      cwd: path.dirname(tarball)
    })
  )
}

function assertInstallable({ tooling, icons }: Tarballs): void {
  const manifest = readPacked(tooling)
  // The override of the installation would hide another version here.
  assert.equal(manifest.dependencies[ICONS_NAME], readPacked(icons).version)
  const versions = [
    manifest.dependencies,
    manifest.optionalDependencies,
    manifest.devDependencies,
    manifest.peerDependencies
  ].flatMap(group => Object.entries(group))
  for (const [name, version] of versions) {
    assert.ok(
      !WORKSPACE_PROTOCOLS.some(protocol => version.startsWith(protocol)),
      `${name} was packed with ${version}.`
    )
  }
}

function install({ app, tarballs }: Installation): void {
  cpSync(FIXTURE, app, {
    recursive: true,
    filter: source => !source.split(path.sep).includes('node_modules')
  })
  const manifestPath = path.join(app, 'package.json')
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'))
  assert.ok(manifest !== null && typeof manifest === 'object')
  const { devDependencies, overrides } = readManifest(JSON.stringify(manifest))
  writeFileSync(
    manifestPath,
    JSON.stringify({
      ...manifest,
      devDependencies: { ...devDependencies, [PACKAGE_NAME]: tarballs.tooling },
      overrides: { ...overrides, [ICONS_NAME]: tarballs.icons }
    })
  )
  run({ file: VP, args: ['install'], cwd: app })
  assert.equal(
    existsSync(path.join(app, 'lefthook.yml')),
    false,
    'Dependency installation must not generate a hook config'
  )
  for (const name of ['lefthook', 'commitlint', 'tsrs']) {
    assert.equal(
      existsSync(path.join(app, 'node_modules/.bin', name)),
      false,
      `${name} must resolve from the tooling package`
    )
  }
}

function lint(app: string): Diagnostic[] {
  // The deliberate violations make lint exit with a non-zero code.
  const result = spawnSync(
    path.join(app, 'node_modules/.bin/vp'),
    ['lint', 'src', 'vite.config.ts', '--format', 'json'],
    { cwd: app, encoding: 'utf8', timeout: COMMAND_TIMEOUT }
  )
  assert.equal(result.status, 1, result.stderr)
  return v.parse(reportSchema, JSON.parse(result.stdout)).diagnostics
}

// A file missing from `files` in package.json only shows up in an installed
// copy: the workspace link serves the whole folder.
function missingExports(app: string): string[] {
  const installed = path.join(app, 'node_modules', PACKAGE_NAME)
  const manifest = readFileSync(path.join(installed, 'package.json'), 'utf8')
  const { exports } = v.parse(exportsSchema, JSON.parse(manifest))
  return Object.values(exports)
    .flatMap(target => {
      if (typeof target !== 'string') return [target.types]
      return target.endsWith('.mjs') && !target.startsWith(SETUP_FILES)
        ? [target, target.replace(/\.mjs$/u, '.d.mts')]
        : [target]
    })
    .filter(target => !existsSync(path.join(installed, target)))
}

function lefthook(app: string, args: string[]): SpawnSyncReturns<string> {
  const binaries = path.join(app, 'node_modules/.bin')
  // The shared jobs call `vp`: the application's own binary answers, with or
  // without the global CLI on the machine.
  return spawnSync(
    path.join(binaries, 'vp'),
    [
      'exec',
      'node',
      'node_modules/@evertondgn/solid-tooling/dist/cli.mjs',
      'lefthook',
      ...args
    ],
    {
      cwd: app,
      encoding: 'utf8',
      timeout: COMMAND_TIMEOUT,
      env: { ...env, PATH: `${binaries}${path.delimiter}${env.PATH ?? ''}` }
    }
  )
}

function sharedHooks(app: string): string[] {
  const result = lefthook(app, ['dump', '--format', 'json'])
  assert.equal(result.status, 0, result.stderr)
  const hooks = v.parse(hooksSchema, JSON.parse(result.stdout))
  return SHARED_HOOKS.filter(name => name in hooks)
}

function checkCommitMessage({
  app,
  message
}: CommitMessage): SpawnSyncReturns<string> {
  const file = path.join(app, 'COMMIT_EDITMSG')
  writeFileSync(file, `${message}\n`)
  const binaries = path.join(app, 'node_modules/.bin')
  return spawnSync(path.join(app, '.git/hooks/commit-msg'), [file], {
    cwd: app,
    encoding: 'utf8',
    timeout: COMMAND_TIMEOUT,
    env: { ...env, PATH: `${binaries}${path.delimiter}${env.PATH ?? ''}` }
  })
}

function isFile(diagnostic: Diagnostic, filename: string): boolean {
  return (
    diagnostic.filename === filename ||
    diagnostic.filename.endsWith(`/${filename}`)
  )
}

function hasError({ diagnostics, expected }: ErrorQuery): boolean {
  return diagnostics.some(
    diagnostic =>
      isFile(diagnostic, expected.filename) &&
      diagnostic.severity === 'error' &&
      diagnostic.code === expected.code
  )
}

test('the fixture declares the same versions as the workspace', () => {
  const workspace = readManifest(
    readFileSync(path.join(WORKSPACE_ROOT, 'package.json'), 'utf8')
  )
  const fixture = readManifest(
    readFileSync(path.join(FIXTURE, 'package.json'), 'utf8')
  )
  for (const name of SHARED_VERSIONS) {
    const expected = workspace.catalog[name] ?? workspace.devDependencies[name]
    assert.equal(fixture.devDependencies[name], expected, name)
  }
  assert.deepEqual(fixture.engines, workspace.engines)
  assert.deepEqual(fixture.devEngines, workspace.devEngines)
})

test('the application installs the packed package and lint applies the plugins', context => {
  const directory = mkdtempSync(path.join(tmpdir(), 'solid-tooling-consumer-'))
  // Sandbox created by this test: removing it directly is the right cleanup.
  context.after(() => rmSync(directory, { recursive: true, force: true }))
  const tarballs = pack(directory)
  assertInstallable(tarballs)
  const app = path.join(directory, 'app')
  install({ app, tarballs })

  run({
    file: 'bun',
    args: [
      path.resolve(
        PACKAGE_ROOT,
        '../../tooling/testing/assert-packed-skill.ts'
      ),
      path.join(app, 'node_modules', PACKAGE_NAME),
      'solid-base-app'
    ],
    cwd: app
  })
  const diagnostics = lint(app)

  for (const expected of EXPECTED) {
    assert.ok(
      hasError({ diagnostics, expected }),
      `${expected.code} was not reported in ${expected.filename}.`
    )
  }
  assert.deepEqual(
    diagnostics.filter(diagnostic =>
      CLEAN_FILES.some(filename => isFile(diagnostic, filename))
    ),
    []
  )
  assert.deepEqual(missingExports(app), [])
})

test('the application extends the shared hooks and the commitlint config', context => {
  const directory = mkdtempSync(path.join(tmpdir(), 'solid-tooling-hooks-'))
  // Sandbox created by this test: removing it directly is the right cleanup.
  context.after(() => rmSync(directory, { recursive: true, force: true }))
  const app = path.join(directory, 'app')
  install({ app, tarballs: pack(directory) })
  // Lefthook finds its config from the root of a Git repository.
  run({ file: 'git', args: ['init', '--quiet'], cwd: app })
  const installed = lefthook(app, ['install'])
  assert.equal(installed.status, 0, installed.stderr)

  assert.deepEqual(sharedHooks(app), SHARED_HOOKS)
  const accepted = checkCommitMessage({ app, message: ACCEPTED_MESSAGE })
  assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr)
  const rejected = checkCommitMessage({ app, message: REJECTED_MESSAGE })
  assert.equal(rejected.status, 1, String(rejected.error))
  assert.match(rejected.stdout + rejected.stderr, /subject-case/u)
})
