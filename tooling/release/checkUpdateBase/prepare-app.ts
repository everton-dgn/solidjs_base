import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { parseJson } from '../mergePullRequest/json.ts'
import type { RunCommand } from '../mergePullRequest/types.ts'
import { RUNTIME, TOOLING } from './constants.ts'
import { runStep } from './run-step.ts'

type JsonRecord = Record<string, unknown>

type AppPreparation = {
  run: RunCommand
  root: string
  folder: string
  version: string
}

type Dependency = { section: unknown; name: string; version: string }

const FIXTURE = 'fixtures/apps/ssr-plain'
const GIT_TIMEOUT = 60_000
// The indentation of the package.json files of the fixtures.
const INDENT = 2

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function addDependency({ section, name, version }: Dependency): JsonRecord {
  return { ...(isRecord(section) ? section : {}), [name]: version }
}

// WHY: the release tag has the fixture with the versions that release tested.
// The fixture of a later commit already declares the new versions and would
// leave the update nothing to change.
export async function prepareApp({
  run,
  root,
  folder,
  version
}: AppPreparation): Promise<string> {
  const tag = `solid-tooling@${version}`
  const lookup = await run({
    file: 'git',
    args: ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`],
    isWrite: false,
    cwd: root,
    timeout: GIT_TIMEOUT
  })
  // The release job checks out one commit, without the tags.
  if (lookup.exitCode !== 0) {
    await runStep({
      run,
      command: {
        file: 'git',
        args: [
          'fetch',
          '--depth=1',
          'origin',
          `refs/tags/${tag}:refs/tags/${tag}`
        ],
        isWrite: true,
        cwd: root,
        timeout: GIT_TIMEOUT
      }
    })
  }
  const archive = path.join(folder, 'fixture.tar')
  await runStep({
    run,
    command: {
      file: 'git',
      args: ['archive', `--output=${archive}`, tag, FIXTURE],
      isWrite: true,
      cwd: root,
      timeout: GIT_TIMEOUT
    }
  })
  await runStep({
    run,
    command: {
      file: 'tar',
      args: ['-xf', archive, '-C', folder],
      isWrite: true,
      timeout: GIT_TIMEOUT
    }
  })
  const app = path.join(folder, FIXTURE)
  const file = path.join(app, 'package.json')
  const manifest = parseJson({
    text: await readFile(file, 'utf8'),
    label: file
  })
  if (!isRecord(manifest)) {
    throw new TypeError(`Unexpected ${file}: expected a JSON object.`)
  }
  // The installed scenarios add the two packages to the fixture the same way.
  const application = {
    ...manifest,
    dependencies: addDependency({
      section: manifest.dependencies,
      name: RUNTIME,
      version
    }),
    devDependencies: addDependency({
      section: manifest.devDependencies,
      name: TOOLING,
      version
    })
  }
  await writeFile(file, `${JSON.stringify(application, undefined, INDENT)}\n`)
  return app
}
