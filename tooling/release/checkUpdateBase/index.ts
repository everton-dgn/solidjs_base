import type { Environment } from '../mergePullRequest/types.ts'
import { describeDuration } from '../mergePullRequest/wait.ts'
import { readRegistry } from '../waitForPinnedPackages/read-registry.ts'
import type { Timing } from '../waitForPinnedPackages/types.ts'
import { ICONS, RUNTIME, TOOLING } from './constants.ts'
import { findMismatches, readExpectedVersions } from './installed-versions.ts'
import { prepareApp } from './prepare-app.ts'
import { runStep } from './run-step.ts'
import type { Versions } from './types.ts'
import { compareVersions, findPreviousVersion } from './versions.ts'

// folder is an empty folder that the check writes the application in.
type UpdateCheck = {
  root: string
  folder: string
  versions: Versions
  timing: Timing
  environment: Environment
}

type ReleaseWait = { environment: Environment; version: string; timing: Timing }

type VersionWait = ReleaseWait & { name: string; deadline: number }

// The first release whose tooling has the update-base command.
const FIRST_UPDATE_BASE = '0.12.0'
// WHY: with the git steps, the npm reads and the wait of --timeout, the
// limits stay within the timeout-minutes of the job, so a step that hangs
// fails here, with its message, before GitHub cancels the job.
const INSTALL_TIMEOUT = 300_000
// The update installs the application again.
const UPDATE_TIMEOUT = 480_000
const DOCTOR_TIMEOUT = 180_000

async function waitForVersion({
  environment,
  name,
  version,
  timing,
  deadline
}: VersionWait): Promise<void> {
  const { run, log, sleep, now } = environment
  const spec = `${name}@${version}`
  let detail = `${spec} was not read`
  for (;;) {
    const remaining = deadline - now()
    if (remaining <= 0) {
      throw new Error(
        `${spec} did not appear on npm within ${describeDuration(timing.timeout)} (${detail}).`
      )
    }
    const reading = await readRegistry({
      run,
      name,
      version,
      timeout: Math.ceil(remaining)
    })
    if (reading.isPublished) {
      log(`${spec} is on npm.`)
      return
    }
    detail = reading.detail ?? `${spec} is not on npm yet`
    log(`  ${detail}. Reading again in ${describeDuration(timing.interval)}.`)
    const left = Math.max(0, deadline - now())
    await sleep(Math.min(timing.interval, left))
  }
}

// WHY: the job starts when the publish jobs end, and npm can answer for a
// while without the new versions. update-base reads them there.
async function waitForRelease({
  environment,
  version,
  timing
}: ReleaseWait): Promise<void> {
  const deadline = environment.now() + timing.timeout
  for (const name of [TOOLING, RUNTIME, ICONS]) {
    await waitForVersion({ environment, name, version, timing, deadline })
  }
}

export async function checkUpdateBase({
  root,
  folder,
  versions,
  timing,
  environment
}: UpdateCheck): Promise<void> {
  const { run, log } = environment
  const { to } = versions
  const from =
    versions.from ??
    (await findPreviousVersion({ run, name: TOOLING, below: to }))
  if (from === undefined) {
    log(`npm has no ${TOOLING} before ${to}, so there is nothing to update.`)
    return
  }
  if (compareVersions(from, FIRST_UPDATE_BASE) < 0) {
    log(
      `${TOOLING}@${from} has no update-base command, which ${FIRST_UPDATE_BASE} added, so there is nothing to check.`
    )
    return
  }
  log(`Installing the fixture application of ${from} from npm.`)
  const app = await prepareApp({ run, root, folder, version: from })
  await runStep({
    run,
    command: {
      file: 'vp',
      args: ['install', '--no-frozen-lockfile'],
      isWrite: true,
      cwd: app,
      timeout: INSTALL_TIMEOUT
    }
  })
  log(
    `Waiting up to ${describeDuration(timing.timeout)} for npm to have ${to}.`
  )
  await waitForRelease({ environment, version: to, timing })
  log(
    await runStep({
      run,
      command: {
        file: 'vp',
        args: ['run', 'update-base', '--to', to],
        isWrite: true,
        cwd: app,
        timeout: UPDATE_TIMEOUT
      }
    })
  )
  const expected = await readExpectedVersions({ run, version: to, app })
  const mismatches = await findMismatches({ app, expected })
  if (mismatches.length > 0) {
    throw new Error(
      [
        `The update from ${from} to ${to} left versions that ${to} does not list:`,
        ...mismatches.map(mismatch => `  ${mismatch}`)
      ].join('\n')
    )
  }
  log(`node_modules has the ${expected.size} versions that ${to} lists.`)
  log(
    await runStep({
      run,
      command: {
        file: 'vp',
        args: ['run', 'doctor'],
        isWrite: false,
        cwd: app,
        timeout: DOCTOR_TIMEOUT
      }
    })
  )
  log(`The application of ${from} updated to ${to}.`)
}
