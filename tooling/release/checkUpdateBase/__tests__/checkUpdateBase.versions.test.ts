import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { CommandResult, RunCommand } from '../../mergePullRequest/types.ts'
import { compareVersions, findPreviousVersion } from '../versions.ts'

const NAME = '@evertondgn/solid-tooling'

function answer(result: CommandResult): RunCommand {
  return () => Promise.resolve(result)
}

function list(value: unknown): RunCommand {
  return answer({ exitCode: 0, stdout: JSON.stringify(value), stderr: '' })
}

describe('compareVersions', () => {
  it('orders the versions by number, part by part', () => {
    assert.deepEqual(
      ['1.0.0', '0.10.0', '0.9.1', '0.9.0'].toSorted(compareVersions),
      ['0.9.0', '0.9.1', '0.10.0', '1.0.0']
    )
    assert.ok(compareVersions('1.0.1', '1.0.2') < 0)
    assert.equal(compareVersions('0.12.0', '0.12.0'), 0)
  })
})

describe('findPreviousVersion', () => {
  it('returns the highest release below the version, without the prereleases', async () => {
    const run = list(['0.0.0-stage', '0.9.0', '0.10.0', '0.11.0', '0.12.0'])

    assert.equal(
      await findPreviousVersion({ run, name: NAME, below: '0.11.0' }),
      '0.10.0'
    )
  })

  it('reads the single version that npm prints as a string', async () => {
    assert.equal(
      await findPreviousVersion({
        run: list('0.9.0'),
        name: NAME,
        below: '0.10.0'
      }),
      '0.9.0'
    )
  })

  it('returns undefined when no release is below the version', async () => {
    assert.equal(
      await findPreviousVersion({
        run: list(['0.12.0']),
        name: NAME,
        below: '0.12.0'
      }),
      undefined
    )
  })

  it('fails when npm prints no version, instead of skipping the check', async () => {
    await assert.rejects(
      findPreviousVersion({
        run: list({ versions: [] }),
        name: NAME,
        below: '0.12.0'
      }),
      {
        message: `npm view ${NAME} versions printed no version: {"versions":[]}`
      }
    )
  })

  it('fails with the first line of npm when it exits with an error', async () => {
    const run = answer({
      exitCode: 1,
      stdout: '',
      stderr: '\nnpm error code E404\nnpm error 404 Not Found\n'
    })

    await assert.rejects(
      findPreviousVersion({ run, name: NAME, below: '0.12.0' }),
      {
        message: `npm view ${NAME} versions exited with code 1: npm error code E404`
      }
    )
  })
})
