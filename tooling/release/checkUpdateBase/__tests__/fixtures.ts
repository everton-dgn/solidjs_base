import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { TestContext } from 'node:test'

import type {
  Command,
  CommandResult,
  Environment
} from '../../mergePullRequest/types.ts'
import { ICONS, RUNTIME, TOOLING } from '../constants.ts'
import { FIXTURE, FROM, TO } from './constants.ts'

// What npm and the application answer in a check from FROM to TO.
type FakeRelease = {
  versions: unknown
  isPublished: boolean
  isTagged: boolean
  // The dependencies of the fixture at the release tag.
  declared: Record<string, string>
  // name@version of each folder of node_modules after the update.
  installed: Record<string, string>
  updateExitCode: number
  doctorExitCode: number
}

type FakeCheck = {
  environment: Environment
  calls: Command[]
  lines: string[]
}

type CheckSetup = { release: FakeRelease; folder: string }

type NpmQuery = { release: FakeRelease; args: readonly string[] }

type Installation = { app: string; installed: Record<string, string> }

type JsonFile = { file: string; value: unknown }

const TOOLING_MANIFEST = {
  name: TOOLING,
  version: TO,
  peerDependencies: { 'vite-plus': '1.12.0', '@inlang/paraglide-js': '3.6.0' },
  peerDependenciesMeta: { '@inlang/paraglide-js': { optional: true } },
  solidBase: {
    schema: 1,
    overrides: {
      vite: 'npm:@voidzero-dev/vite-plus-core@8.5.0',
      vitest: '5.2.0',
      '@solidjs/signals': '2.0.6'
    },
    dependencies: { '@inlang/plugin-message-format': '4.7.0' }
  }
}

const RUNTIME_MANIFEST = {
  name: RUNTIME,
  version: TO,
  peerDependencies: { 'solid-js': '2.0.6', '@solidjs/web': '2.0.6' }
}

// The node_modules that the update of an application without translations
// leaves with the manifests above.
const UPDATED: Record<string, string> = {
  [TOOLING]: `${TOOLING}@${TO}`,
  [RUNTIME]: `${RUNTIME}@${TO}`,
  [ICONS]: `${ICONS}@${TO}`,
  'solid-js': 'solid-js@2.0.6',
  '@solidjs/web': '@solidjs/web@2.0.6',
  'vite-plus': 'vite-plus@1.12.0',
  vite: '@voidzero-dev/vite-plus-core@8.5.0',
  vitest: 'vitest@5.2.0',
  '@solidjs/signals': '@solidjs/signals@2.0.6'
}

function passed(stdout: string): CommandResult {
  return { exitCode: 0, stdout, stderr: '' }
}

async function writeJson({ file, value }: JsonFile): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify(value))
}

// npm 12 prints the manifest of one version in a list, and the fake answers
// the runtime without it, as older releases do.
function answerNpm({ release, args }: NpmQuery): CommandResult {
  const [, spec = '', field] = args
  if (field === 'versions') return passed(JSON.stringify(release.versions))
  if (field === 'version') {
    const version = spec.slice(spec.lastIndexOf('@') + 1)
    return release.isPublished
      ? passed(JSON.stringify(version))
      : { exitCode: 1, stdout: '', stderr: 'npm error code E404' }
  }
  return spec.startsWith(TOOLING)
    ? passed(JSON.stringify([TOOLING_MANIFEST]))
    : passed(JSON.stringify(RUNTIME_MANIFEST))
}

async function install({ app, installed }: Installation): Promise<void> {
  for (const [folder, spec] of Object.entries(installed)) {
    const separator = spec.lastIndexOf('@')
    await writeJson({
      file: path.join(app, 'node_modules', folder, 'package.json'),
      value: {
        name: spec.slice(0, separator),
        version: spec.slice(separator + 1)
      }
    })
  }
}

export function describeCall({ file, args }: Command): string {
  return [file, ...args].join(' ')
}

export function fakeRelease(): FakeRelease {
  return {
    versions: ['0.0.0-stage', '0.11.0', FROM, TO],
    isPublished: true,
    isTagged: true,
    declared: { 'solid-js': '2.0.5', 'vite-plus': '1.11.1' },
    installed: { ...UPDATED },
    updateExitCode: 0,
    doctorExitCode: 0
  }
}

export async function makeFolder(context: TestContext): Promise<string> {
  const folder = await mkdtemp(path.join(tmpdir(), 'check-update-base-test-'))
  context.after(() => rm(folder, { recursive: true, force: true }))
  return folder
}

// The tar extraction writes the fixture and update-base writes node_modules,
// so the check reads real files.
export function fakeCheck({ release, folder }: CheckSetup): FakeCheck {
  const calls: Command[] = []
  const lines: string[] = []
  const app = path.join(folder, FIXTURE)
  let clock = 0
  const run = async (command: Command): Promise<CommandResult> => {
    calls.push(command)
    const [action, task] = command.args
    if (command.file === 'npm') {
      return answerNpm({ release, args: command.args })
    }
    if (command.file === 'git') {
      const isMissingTag = action === 'rev-parse' && !release.isTagged
      return { exitCode: isMissingTag ? 1 : 0, stdout: '', stderr: '' }
    }
    if (command.file === 'tar') {
      await writeJson({
        file: path.join(app, 'package.json'),
        value: { name: 'scenario-ssr-plain', dependencies: release.declared }
      })
      return passed('')
    }
    if (task === 'update-base') {
      await install({ app, installed: release.installed })
      return { ...passed(`Solid Base ${TO}`), exitCode: release.updateExitCode }
    }
    if (task === 'doctor') {
      return {
        ...passed('Checks: 24 passed'),
        exitCode: release.doctorExitCode
      }
    }
    return passed('')
  }
  const environment: Environment = {
    run,
    log: line => lines.push(line),
    sleep: milliseconds => {
      clock += milliseconds
      return Promise.resolve()
    },
    now: () => clock
  }
  return { environment, calls, lines }
}
