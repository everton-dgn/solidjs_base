import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { execPath } from 'node:process'
import { describe, it, type TestContext } from 'node:test'
import { promisify } from 'node:util'

import { makeFolder } from './fixtures.ts'

type CommandRun = { context: TestContext; args: readonly string[] }

type CommandOutcome = { exitCode: unknown; stdout: string; stderr: string }

type ExitFailure = { code: unknown; stdout: string; stderr: string }

const execute = promisify(execFile)

const COMMAND = path.resolve(import.meta.dirname, '../../check-update-base.ts')
// An npm whose only release of the tooling before 0.12.0 has no update-base.
const NPM = `#!/bin/sh\necho '["0.10.0","0.11.0"]'\n`
const EXECUTABLE = 0o755
const PROCESS_TIMEOUT = 30_000

// execFile rejects when the command exits with a code other than zero.
function isExitFailure(error: unknown): error is ExitFailure {
  return (
    error instanceof Error &&
    'code' in error &&
    'stdout' in error &&
    typeof error.stdout === 'string' &&
    'stderr' in error &&
    typeof error.stderr === 'string'
  )
}

// WHY: PATH holds only the folder of the fake npm, so the command cannot reach
// a real npm, git or vp of the machine.
async function runCommand({
  context,
  args
}: CommandRun): Promise<CommandOutcome> {
  const bin = path.join(await makeFolder(context), 'bin')
  await mkdir(bin)
  await writeFile(path.join(bin, 'npm'), NPM)
  await chmod(path.join(bin, 'npm'), EXECUTABLE)
  try {
    const { stdout, stderr } = await execute(execPath, [COMMAND, ...args], {
      env: { PATH: bin },
      encoding: 'utf8',
      timeout: PROCESS_TIMEOUT
    })
    return { exitCode: 0, stdout, stderr }
  } catch (error) {
    if (!isExitFailure(error)) throw error
    return { exitCode: error.code, stdout: error.stdout, stderr: error.stderr }
  }
}

describe('check-update-base command', () => {
  it('exits with 0 when the previous release on npm has no update-base command', async context => {
    const { exitCode, stdout, stderr } = await runCommand({
      context,
      args: ['--to', '0.12.0']
    })

    assert.equal(exitCode, 0, stderr)
    assert.equal(
      stdout,
      '@evertondgn/solid-tooling@0.11.0 has no update-base command, which 0.12.0 added, so there is nothing to check.\n'
    )
  })

  it('exits with 1 and the message when --to is missing', async context => {
    const { exitCode, stdout, stderr } = await runCommand({ context, args: [] })

    assert.equal(exitCode, 1)
    assert.equal(stdout, '')
    assert.equal(
      stderr,
      'error: Pass the version to update to, as in: node tooling/release/check-update-base.ts --to 0.13.0\n'
    )
  })

  it('prints the help', async context => {
    const { exitCode, stdout } = await runCommand({ context, args: ['--help'] })

    assert.equal(exitCode, 0)
    assert.ok(
      stdout.startsWith(
        'Usage: node tooling/release/check-update-base.ts --to <version>\n'
      ),
      stdout
    )
  })
})
