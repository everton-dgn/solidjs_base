import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, it } from 'node:test'

import { ICONS, RUNTIME, TOOLING } from '../constants.ts'
import { checkUpdateBase } from '../index.ts'
import { FIXTURE, FROM, ROOT, TO } from './constants.ts'
import { describeCall, fakeCheck, fakeRelease, makeFolder } from './fixtures.ts'

// Milliseconds: three reads of npm fit in the wait.
const TIMING = { timeout: 1000, interval: 400 }

describe('checkUpdateBase', () => {
  it('updates the fixture of the previous release and checks node_modules and the doctor', async context => {
    const folder = await makeFolder(context)
    const { environment, calls, lines } = fakeCheck({
      release: fakeRelease(),
      folder
    })

    await checkUpdateBase({
      root: ROOT,
      folder,
      versions: { from: undefined, to: TO },
      timing: TIMING,
      environment
    })

    const app = path.join(folder, FIXTURE)
    const archive = path.join(folder, 'fixture.tar')
    assert.deepEqual(
      calls.map(call => describeCall(call)),
      [
        `npm view ${TOOLING} versions --json --prefer-online`,
        `git rev-parse --verify --quiet refs/tags/solid-tooling@${FROM}`,
        `git archive --output=${archive} solid-tooling@${FROM} ${FIXTURE}`,
        `tar -xf ${archive} -C ${folder}`,
        'vp install --no-frozen-lockfile',
        `npm view ${TOOLING}@${TO} version --json --prefer-online`,
        `npm view ${RUNTIME}@${TO} version --json --prefer-online`,
        `npm view ${ICONS}@${TO} version --json --prefer-online`,
        `vp run update-base --to ${TO}`,
        `npm view ${TOOLING}@${TO} --json --prefer-online`,
        `npm view ${RUNTIME}@${TO} --json --prefer-online`,
        'vp run doctor'
      ]
    )
    assert.ok(
      calls.filter(call => call.file === 'vp').every(call => call.cwd === app)
    )
    const manifest: unknown = JSON.parse(
      await readFile(path.join(app, 'package.json'), 'utf8')
    )
    assert.deepEqual(manifest, {
      name: 'scenario-ssr-plain',
      dependencies: {
        'solid-js': '2.0.5',
        'vite-plus': '1.11.1',
        [RUNTIME]: FROM
      },
      devDependencies: { [TOOLING]: FROM }
    })
    assert.ok(
      lines.includes(`node_modules has the 9 versions that ${TO} lists.`)
    )
    assert.equal(lines.at(-1), `The application of ${FROM} updated to ${TO}.`)
  })

  it('fetches the release tag that the clone does not have', async context => {
    const folder = await makeFolder(context)
    const release = fakeRelease()
    release.isTagged = false
    const { environment, calls } = fakeCheck({ release, folder })

    await checkUpdateBase({
      root: ROOT,
      folder,
      versions: { from: FROM, to: TO },
      timing: TIMING,
      environment
    })

    const tag = `refs/tags/solid-tooling@${FROM}`
    const fetch = calls.find(call => call.args[0] === 'fetch')
    assert.ok(fetch)
    assert.equal(
      describeCall(fetch),
      `git fetch --depth=1 origin ${tag}:${tag}`
    )
    assert.equal(fetch.cwd, ROOT)
    assert.ok(!calls.some(call => call.args.includes('versions')))
  })

  it('checks nothing when the previous release has no update-base command', async context => {
    const folder = await makeFolder(context)
    const release = fakeRelease()
    release.versions = ['0.10.0', '0.11.0', TO]
    const { environment, calls, lines } = fakeCheck({ release, folder })

    await checkUpdateBase({
      root: ROOT,
      folder,
      versions: { from: undefined, to: TO },
      timing: TIMING,
      environment
    })

    assert.deepEqual(
      calls.map(call => describeCall(call)),
      [`npm view ${TOOLING} versions --json --prefer-online`]
    )
    assert.deepEqual(lines, [
      `${TOOLING}@0.11.0 has no update-base command, which 0.12.0 added, so there is nothing to check.`
    ])
  })
})

describe('checkUpdateBase failures', () => {
  it('lists each folder of node_modules that has another version than the release lists', async context => {
    const folder = await makeFolder(context)
    const release = fakeRelease()
    release.installed['solid-js'] = 'solid-js@2.0.5'
    release.installed.vite = 'vite@8.5.0'
    delete release.installed['@solidjs/signals']
    const { environment, calls } = fakeCheck({ release, folder })

    await assert.rejects(
      checkUpdateBase({
        root: ROOT,
        folder,
        versions: { from: FROM, to: TO },
        timing: TIMING,
        environment
      }),
      {
        message: [
          `The update from ${FROM} to ${TO} left versions that ${TO} does not list:`,
          '  node_modules/solid-js has solid-js@2.0.5, not solid-js@2.0.6',
          '  node_modules/vite has vite@8.5.0, not @voidzero-dev/vite-plus-core@8.5.0',
          '  node_modules/@solidjs/signals has no package, not @solidjs/signals@2.0.6'
        ].join('\n')
      }
    )
    assert.ok(!calls.some(call => call.args[1] === 'doctor'))
  })

  it('expects the listed dependencies and optional peers only when the application declares them', async context => {
    const folder = await makeFolder(context)
    const release = fakeRelease()
    release.declared['@inlang/plugin-message-format'] = '4.6.4'
    release.declared['@inlang/paraglide-js'] = '3.5.1'
    const { environment } = fakeCheck({ release, folder })

    await assert.rejects(
      checkUpdateBase({
        root: ROOT,
        folder,
        versions: { from: FROM, to: TO },
        timing: TIMING,
        environment
      }),
      error =>
        error instanceof Error &&
        error.message.includes(
          'node_modules/@inlang/plugin-message-format has no package, not @inlang/plugin-message-format@4.7.0'
        ) &&
        error.message.includes(
          'node_modules/@inlang/paraglide-js has no package, not @inlang/paraglide-js@3.6.0'
        )
    )
  })

  it('fails with the output of update-base and runs no doctor', async context => {
    const folder = await makeFolder(context)
    const release = fakeRelease()
    release.updateExitCode = 1
    const { environment, calls } = fakeCheck({ release, folder })

    await assert.rejects(
      checkUpdateBase({
        root: ROOT,
        folder,
        versions: { from: FROM, to: TO },
        timing: TIMING,
        environment
      }),
      {
        message: `vp run update-base --to ${TO} exited with code 1 in ${path.join(folder, FIXTURE)}:\nSolid Base ${TO}`
      }
    )
    assert.ok(!calls.some(call => call.args[1] === 'doctor'))
  })

  it('fails with the output of the doctor', async context => {
    const folder = await makeFolder(context)
    const release = fakeRelease()
    release.doctorExitCode = 1
    const { environment } = fakeCheck({ release, folder })

    await assert.rejects(
      checkUpdateBase({
        root: ROOT,
        folder,
        versions: { from: FROM, to: TO },
        timing: TIMING,
        environment
      }),
      /^Error: vp run doctor exited with code 1 in .+:\nChecks: 24 passed$/u
    )
  })

  it('fails before update-base when npm does not have the release in time', async context => {
    const folder = await makeFolder(context)
    const release = fakeRelease()
    release.isPublished = false
    const { environment, calls, lines } = fakeCheck({ release, folder })

    await assert.rejects(
      checkUpdateBase({
        root: ROOT,
        folder,
        versions: { from: FROM, to: TO },
        timing: TIMING,
        environment
      }),
      {
        message: `${TOOLING}@${TO} did not appear on npm within 1 second(s) (${TOOLING}@${TO} is not on npm yet).`
      }
    )
    assert.ok(!calls.some(call => call.args[1] === 'update-base'))
    assert.ok(
      lines.includes(
        `  ${TOOLING}@${TO} is not on npm yet. Reading again in 400 millisecond(s).`
      )
    )
  })
})
