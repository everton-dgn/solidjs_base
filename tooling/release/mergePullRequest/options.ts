import { parseArgs } from 'node:util'

import {
  MILLISECONDS_PER_MINUTE,
  MILLISECONDS_PER_SECOND,
  readDuration
} from '../readDuration/index.ts'
import type { MergeRequest } from './types.ts'

type Options =
  | { isHelp: true }
  | ({ isHelp: false } & Omit<MergeRequest, 'environment'>)

const FULL_SHA = /^[\da-f]{40}$/iu

function readSha(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  if (!FULL_SHA.test(value)) {
    throw new Error(
      `--sha takes the full head of the pull request, 40 characters, not "${value}".`
    )
  }
  return value.toLowerCase()
}

function readNumber(positionals: readonly string[]): number {
  const [value] = positionals
  if (positionals.length !== 1 || !value || !/^[1-9]\d*$/u.test(value)) {
    throw new Error(
      'Pass the number of one pull request, as in: vp run release:merge 42'
    )
  }
  return Number(value)
}

export const USAGE = `Usage: vp run release:merge <number> [--sha <head>] [--dry-run]
         [--interval <seconds>] [--timeout <minutes>] [--registry-timeout <minutes>]

Merges a pull request with a merge commit, as docs/releasing.md describes, and
checks the publication of a release pull request.

  --sha <head>                  The full head you reviewed. The command stops when
                                the pull request has another head. Required for a
                                release pull request, whose merge publishes on
                                npm; --dry-run prints it
  --dry-run                     Read the state and print what would happen, without
                                updating the branch, approving a run or merging
  --interval <seconds>          Time between two reads of a check, a workflow run
                                or the registry (default 30)
  --timeout <minutes>           Longest wait for the new head after an update, for
                                CI required, and for the Release workflow after
                                the merge (default 60)
  --registry-timeout <minutes>  Longest wait for each version on npm (default 10)
  -h, --help                    Print this help`

export function readOptions(args: readonly string[]): Options {
  const { values, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    strict: true,
    options: {
      sha: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      interval: { type: 'string', default: '30' },
      timeout: { type: 'string', default: '60' },
      'registry-timeout': { type: 'string', default: '10' }
    }
  })
  if (values.help) return { isHelp: true }
  return {
    isHelp: false,
    number: readNumber(positionals),
    expectedSha: readSha(values.sha),
    isDryRun: values['dry-run'],
    timing: {
      interval: readDuration({
        option: 'interval',
        value: values.interval,
        unit: MILLISECONDS_PER_SECOND
      }),
      checkTimeout: readDuration({
        option: 'timeout',
        value: values.timeout,
        unit: MILLISECONDS_PER_MINUTE
      }),
      registryTimeout: readDuration({
        option: 'registry-timeout',
        value: values['registry-timeout'],
        unit: MILLISECONDS_PER_MINUTE
      })
    }
  }
}
