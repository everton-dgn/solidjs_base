import { parseArgs } from 'node:util'

import {
  MILLISECONDS_PER_MINUTE,
  MILLISECONDS_PER_SECOND,
  readDuration
} from '../readDuration/index.ts'
import type { Timing } from '../waitForPinnedPackages/types.ts'
import type { Versions } from './types.ts'
import { compareVersions, isReleaseVersion } from './versions.ts'

type Options =
  | { isHelp: true }
  | { isHelp: false; versions: Versions; timing: Timing }

type VersionOption = { option: string; value: string }

type VersionValues = { from: string | undefined; to: string | undefined }

function readVersion({ option, value }: VersionOption): string {
  if (!isReleaseVersion(value)) {
    throw new Error(
      `--${option} takes a version such as 0.13.0, not "${value}".`
    )
  }
  return value
}

function readVersions({ from, to }: VersionValues): Versions {
  if (to === undefined) {
    throw new Error(
      'Pass the version to update to, as in: node tooling/release/check-update-base.ts --to 0.13.0'
    )
  }
  const target = readVersion({ option: 'to', value: to })
  if (from === undefined) return { from, to: target }
  const source = readVersion({ option: 'from', value: from })
  if (compareVersions(source, target) > 0) {
    throw new Error(`--from ${source} is newer than --to ${target}.`)
  }
  return { from: source, to: target }
}

export const USAGE = `Usage: node tooling/release/check-update-base.ts --to <version>
         [--from <version>] [--timeout <minutes>] [--interval <seconds>]

Installs the fixture application of the --from release with its packages from
npm, runs vp run update-base --to <version> in it, compares node_modules with
the versions that the release on npm lists and runs vp run doctor, as
docs/releasing.md#the-update-check describes.

  --to <version>        The release to update to
  --from <version>      The release to update from (default: the highest one
                        below --to on npm)
  --timeout <minutes>   Longest wait for npm to have --to (default 10)
  --interval <seconds>  Time between two reads of the registry (default 15)
  -h, --help            Print this help`

export function readOptions(args: readonly string[]): Options {
  const { values } = parseArgs({
    args: [...args],
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      to: { type: 'string' },
      from: { type: 'string' },
      timeout: { type: 'string', default: '10' },
      interval: { type: 'string', default: '15' }
    }
  })
  if (values.help) return { isHelp: true }
  return {
    isHelp: false,
    versions: readVersions({ from: values.from, to: values.to }),
    timing: {
      timeout: readDuration({
        option: 'timeout',
        value: values.timeout,
        unit: MILLISECONDS_PER_MINUTE
      }),
      interval: readDuration({
        option: 'interval',
        value: values.interval,
        unit: MILLISECONDS_PER_SECOND
      })
    }
  }
}
