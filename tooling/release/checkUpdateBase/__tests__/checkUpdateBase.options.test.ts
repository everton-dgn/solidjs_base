import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { readOptions } from '../options.ts'

describe('checkUpdateBase options', () => {
  it('reads --to and finds --from on npm by default', () => {
    assert.deepEqual(readOptions(['--to', '0.13.0']), {
      isHelp: false,
      versions: { from: undefined, to: '0.13.0' },
      timing: { timeout: 600_000, interval: 15_000 }
    })
  })

  it('reads --from, --timeout and --interval', () => {
    assert.deepEqual(
      readOptions([
        '--from',
        '0.12.0',
        '--to',
        '0.13.0',
        '--timeout',
        '2',
        '--interval',
        '5'
      ]),
      {
        isHelp: false,
        versions: { from: '0.12.0', to: '0.13.0' },
        timing: { timeout: 120_000, interval: 5000 }
      }
    )
  })

  it('accepts the same version in --from and --to', () => {
    const options = readOptions(['--from', '0.12.0', '--to', '0.12.0'])

    assert.ok(!options.isHelp)
    assert.deepEqual(options.versions, { from: '0.12.0', to: '0.12.0' })
  })

  it('prints the help without --to', () => {
    assert.deepEqual(readOptions(['--help']), { isHelp: true })
  })

  it('requires --to', () => {
    assert.throws(() => readOptions([]), {
      message:
        'Pass the version to update to, as in: node tooling/release/check-update-base.ts --to 0.13.0'
    })
  })

  it('refuses a version that is not a release', () => {
    assert.throws(() => readOptions(['--to', 'v0.13.0']), {
      message: '--to takes a version such as 0.13.0, not "v0.13.0".'
    })
    assert.throws(
      () => readOptions(['--from', '0.13.0-rc.1', '--to', '0.13.0']),
      {
        message: '--from takes a version such as 0.13.0, not "0.13.0-rc.1".'
      }
    )
  })

  it('refuses --from newer than --to', () => {
    assert.throws(() => readOptions(['--from', '0.13.0', '--to', '0.12.0']), {
      message: '--from 0.13.0 is newer than --to 0.12.0.'
    })
  })

  it('refuses an unknown option', () => {
    assert.throws(() => readOptions(['--to', '0.13.0', '--app', 'x']), {
      code: 'ERR_PARSE_ARGS_UNKNOWN_OPTION'
    })
  })
})
