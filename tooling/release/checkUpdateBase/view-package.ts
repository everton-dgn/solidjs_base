import { parseJson } from '../mergePullRequest/json.ts'
import type { RunCommand } from '../mergePullRequest/types.ts'

type PackageView = { run: RunCommand; spec: string; field?: string }

const REGISTRY_TIMEOUT = 60_000

// WHY: --prefer-online, as in the wait for the pinned packages, because npm
// would answer from its cache without the versions published after the first
// read.
export async function viewPackage({
  run,
  spec,
  field
}: PackageView): Promise<unknown> {
  const fields = field === undefined ? [] : [field]
  const label = ['npm view', spec, ...fields].join(' ')
  const result = await run({
    file: 'npm',
    args: ['view', spec, ...fields, '--json', '--prefer-online'],
    isWrite: false,
    timeout: REGISTRY_TIMEOUT
  })
  if (result.exitCode !== 0) {
    const detail = result.stderr
      .trim()
      .split('\n')
      .find(line => line.length > 0)
    throw new Error(
      `${label} exited with code ${result.exitCode}: ${detail ?? 'no output'}`
    )
  }
  return parseJson({ text: result.stdout, label })
}
