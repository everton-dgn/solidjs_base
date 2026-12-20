import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import * as v from 'valibot'

import { isExactVersion } from '../../semver.ts'
import { GUIDE, RUNTIME, TOOLING } from '../constants.ts'
import type { Release } from '../types.ts'
import { UpdateError } from '../UpdateError/index.ts'

type PackageVersion = { name: string; version: string }

const run = promisify(execFile)
// npm alone waits for a registry that does not answer for up to 15 minutes.
const READ_TIMEOUT_MS = 120_000
const versionsSchema = v.optional(v.record(v.string(), v.string()), {})
const publishedSchema = v.object({
  version: v.string(),
  engines: v.object({ node: v.string() }),
  dependencies: versionsSchema,
  peerDependencies: versionsSchema,
  solidBase: v.optional(v.unknown())
})
// WHY: the command of one version reads the releases after it, so a later
// shape of the field has to stop it instead of being read by halves.
const testedSchema = v.object({
  schema: v.literal(1),
  dependencies: v.record(v.string(), v.string()),
  overrides: v.record(v.string(), v.string())
})
type Published = v.InferOutput<typeof publishedSchema>

async function readPublished({
  name,
  version
}: PackageVersion): Promise<Published> {
  const spec = `${name}@${version}`
  let printed: unknown
  try {
    const { stdout } = await run(
      'npm',
      ['view', spec, '--json', '--prefer-online'],
      { timeout: READ_TIMEOUT_MS }
    )
    printed = JSON.parse(stdout)
  } catch (error) {
    throw new UpdateError(`Could not read ${spec} from the npm registry.`, {
      cause: error
    })
  }
  // npm 12 prints a list even for one version, and npm 11 prints the object.
  const published = v.safeParse(
    publishedSchema,
    Array.isArray(printed) ? printed[0] : printed
  )
  if (!published.success) {
    throw new UpdateError(
      `npm view ${spec} printed no manifest this command reads.`
    )
  }
  const { output } = published
  if (isExactVersion(version) && output.version !== version) {
    throw new UpdateError(`npm view ${spec} printed ${output.version}.`)
  }
  return output
}

export async function readRelease(target: string): Promise<Release> {
  const tooling = await readPublished({ name: TOOLING, version: target })
  const { version } = tooling
  const tested = v.safeParse(testedSchema, tooling.solidBase)
  if (!tested.success) {
    throw new UpdateError(
      `${TOOLING}@${version} does not list its tested versions in a form this command reads. Update by hand: ${GUIDE}`
    )
  }
  return {
    version,
    node: tooling.engines.node,
    dependencies: tested.output.dependencies,
    overrides: tested.output.overrides,
    tooling,
    runtime: await readPublished({ name: RUNTIME, version })
  }
}
