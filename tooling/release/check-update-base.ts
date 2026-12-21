import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { setTimeout } from 'node:timers/promises'

import { checkUpdateBase } from './checkUpdateBase/index.ts'
import { readOptions, USAGE } from './checkUpdateBase/options.ts'
import type { Versions } from './checkUpdateBase/types.ts'
import { createRunner } from './mergePullRequest/runner.ts'
import type { Environment } from './mergePullRequest/types.ts'
import type { Timing } from './waitForPinnedPackages/types.ts'

type CheckOptions = { versions: Versions; timing: Timing }

// process.argv starts with the Node executable and the path of this script.
const FIRST_ARGUMENT = 2
// The limit of the longest step, the update with its installation. Each step
// passes the limit of its own.
const COMMAND_TIMEOUT = 480_000
// The workspace root from the place of this file, where the release tags are.
const ROOT = path.resolve(import.meta.dirname, '../..')

function writeLine(line: string): void {
  process.stdout.write(`${line}\n`)
}

const environment: Environment = {
  run: createRunner(COMMAND_TIMEOUT),
  log: writeLine,
  sleep: milliseconds => setTimeout(milliseconds),
  now: () => Date.now()
}

async function check({ versions, timing }: CheckOptions): Promise<void> {
  const folder = await mkdtemp(path.join(tmpdir(), 'check-update-base-'))
  try {
    await checkUpdateBase({ root: ROOT, folder, versions, timing, environment })
  } catch (error) {
    writeLine(`The application stays in ${folder} for inspection.`)
    throw error
  }
  await rm(folder, { recursive: true, force: true })
}

try {
  const options = readOptions(process.argv.slice(FIRST_ARGUMENT))
  if (options.isHelp) {
    writeLine(USAGE)
  } else {
    await check(options)
  }
} catch (error) {
  const message = error instanceof Error ? error.message : JSON.stringify(error)
  process.stderr.write(`error: ${message}\n`)
  process.exitCode = 1
}
