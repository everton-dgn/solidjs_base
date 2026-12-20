import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { realpath, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

import { findInstallRoot } from '../findInstallRoot/index.ts'
import { isExactVersion } from '../semver.ts'
import { GUIDE, ICONS, RUNTIME, TOOLING } from './constants.ts'
import {
  readManifest,
  readPnpmFile,
  replaceVersions
} from './declarations/index.ts'
import { installedVersion } from './installedVersion/index.ts'
import { assertNotOlder, planUpdate } from './planUpdate/index.ts'
import { readRelease } from './readRelease/index.ts'
import type { DeclarationFile, Release, UpdatePlan } from './types.ts'
import { UpdateError } from './UpdateError/index.ts'
import { usesNpm } from './usesNpm/index.ts'

type UpdateOptions = { root: string; target?: string; isDryRun: boolean }
type Inspection = { root: string; release: Release }
type Declarations = {
  files: DeclarationFile[]
  installRoot: string | undefined
}
type Reading = { plan: UpdatePlan; files: DeclarationFile[] }
type Preview = Inspection & { plan: UpdatePlan }
type InstallRun = { root: string; args: string[] }

const CHANGELOGS = new Map([
  [TOOLING, 'solid-tooling'],
  [RUNTIME, 'solid-runtime'],
  [ICONS, 'vite-plugin-solid-icons']
])
const REPOSITORY = 'https://github.com/everton-dgn/solidjs_base/blob/main'

function print(lines: string[]): void {
  process.stdout.write(`${lines.join('\n')}\n`)
}

async function readDeclarations(root: string): Promise<Declarations> {
  const installRoot = await findInstallRoot(root)
  const dirs = installRoot === root ? [root] : [root, installRoot]
  const files = await Promise.all(
    dirs.map(dir => readManifest(path.join(dir, 'package.json')))
  )
  const pnpmFile = await readPnpmFile(installRoot)
  if (pnpmFile) files.push(pnpmFile)
  const isShared =
    installRoot !== root || files.some(({ isWorkspace }) => isWorkspace)
  return { files, installRoot: isShared ? installRoot : undefined }
}

async function inspect({ root, release }: Inspection): Promise<Reading> {
  const { files, installRoot } = await readDeclarations(root)
  const names = files.flatMap(({ dependencies }) =>
    dependencies.map(({ name }) => name)
  )
  const installed = new Map<string, string | undefined>()
  for (const name of new Set(names)) {
    installed.set(name, await installedVersion({ root, name }))
  }
  const input = {
    release,
    files,
    installed,
    node: process.versions.node,
    installRoot
  }
  assertNotOlder(input)
  return { plan: planUpdate(input), files }
}

function preview({ root, release, plan }: Preview): string[] {
  const changes = plan.changes.map(
    ({ file, name, from, to }) =>
      `  ${path.relative(root, file)}  ${name}  ${from} -> ${to}`
  )
  const isBrowserChanged = plan.changes.some(({ name }) =>
    name.includes('playwright')
  )
  return [
    `Solid Base ${release.version}`,
    '',
    ...(changes.length > 0 ? changes : ['  No declaration changes.']),
    '',
    'Read what changed before running the application:',
    ...[...CHANGELOGS.values()].map(
      folder => `  ${REPOSITORY}/packages/${folder}/CHANGELOG.md`
    ),
    ...(isBrowserChanged
      ? ['Playwright changed: download its Chromium after the installation.']
      : [])
  ]
}

async function runInstall({ root, args }: InstallRun): Promise<boolean> {
  const child = spawn('vp', ['install', ...args], {
    cwd: root,
    stdio: 'inherit'
  })
  try {
    await once(child, 'exit')
    return child.exitCode === 0
  } catch (error) {
    process.stderr.write(`${String(error)}\n`)
    return false
  }
}

async function install(root: string): Promise<boolean> {
  // WHY: package managers freeze the lockfile in CI, and this installation
  // exists to change it.
  const args = ['--no-frozen-lockfile']
  // WHY: with a lockfile, npm compares each new exact peer with the version
  // still installed and stops with ERESOLVE. The first run installs the
  // declared versions without comparing them; the second one checks the peers.
  if (await usesNpm(root)) {
    const isWritten = await runInstall({
      root,
      args: [...args, '--', '--legacy-peer-deps']
    })
    if (!isWritten) return false
  }
  return runInstall({ root, args })
}

async function applyPlan({ plan, files }: Reading): Promise<void> {
  for (const { file, text } of files) {
    const changes = plan.changes.filter(change => change.file === file)
    if (changes.length === 0) continue
    try {
      await writeFile(file, replaceVersions({ text, changes }))
    } catch (error) {
      throw new UpdateError(
        `Could not write ${file}. Fix it and run the command again, which makes the changes that are missing.`,
        { cause: error }
      )
    }
  }
}

async function update({
  root: givenRoot,
  target = 'latest',
  isDryRun
}: UpdateOptions): Promise<number> {
  if (target !== 'latest' && !isExactVersion(target)) {
    throw new UpdateError(
      `--to takes an exact version, such as 0.13.0: ${target}`
    )
  }
  const root = await realpath(givenRoot)
  const release = await readRelease(target)
  const reading = await inspect({ root, release })
  const { plan } = reading
  if (plan.changes.length + plan.outdated.length + plan.blockers.length === 0) {
    print([
      `The application already has the versions of Solid Base ${release.version}.`,
      'If the last installation failed, run vp install.'
    ])
    return 0
  }
  print(preview({ root, release, plan }))
  if (plan.blockers.length > 0) {
    print([
      '',
      'Resolve these first, then run the command again:',
      ...plan.blockers.map(blocker => `  ${blocker}`),
      `The manual update is in ${GUIDE}`
    ])
  }
  if (isDryRun) return 0
  if (plan.blockers.length > 0) {
    print(['', 'No file was changed.'])
    return 1
  }
  await applyPlan(reading)
  const isInstalled = await install(root)
  const { plan: rest } = await inspect({ root, release })
  const isAligned = rest.changes.length + rest.outdated.length === 0
  if (!isInstalled && isAligned) {
    print([
      '',
      'The new versions are installed, but the last installation failed.',
      'Fix the error above and run vp install.'
    ])
    return 1
  }
  if (!isAligned) {
    print([
      '',
      'The manifest has the new versions, but the installation does not.',
      ...rest.outdated.map(name => `  ${name}`),
      'Fix the installation and run the command again.'
    ])
    return 1
  }
  print([
    '',
    `The application uses Solid Base ${release.version}. Now run:`,
    '  vp run agents',
    '  vp run doctor'
  ])
  return 0
}

export async function updateBase(options: UpdateOptions): Promise<number> {
  try {
    return await update(options)
  } catch (error) {
    if (!(error instanceof UpdateError)) throw error
    const { cause } = error
    const lines = [
      error.message,
      ...(cause instanceof Error ? [cause.message] : [])
    ]
    process.stderr.write(`${lines.join('\n')}\n`)
    return 1
  }
}
