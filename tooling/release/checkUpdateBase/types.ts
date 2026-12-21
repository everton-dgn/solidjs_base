import type { Environment } from '../mergePullRequest/types.ts'
import type { Timing } from '../waitForPinnedPackages/types.ts'

// from is undefined when the check finds it on npm.
export type Versions = { from: string | undefined; to: string }

// folder is an empty folder that the check writes the application in.
export type UpdateCheck = {
  root: string
  folder: string
  versions: Versions
  timing: Timing
  environment: Environment
}
