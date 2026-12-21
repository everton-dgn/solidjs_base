import type { RunCommand } from '../mergePullRequest/types.ts'
import { viewPackage } from './view-package.ts'

type VersionSearch = { run: RunCommand; name: string; below: string }

// The versions that the release group publishes, without a prerelease part.
const RELEASE_VERSION = /^(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)$/u

function readParts(version: string): number[] {
  const parts = RELEASE_VERSION.exec(version)?.groups
  if (!parts) {
    throw new Error(`${version} is not a version such as 0.13.0.`)
  }
  return [parts.major, parts.minor, parts.patch].map(Number)
}

export function isReleaseVersion(version: string): boolean {
  return RELEASE_VERSION.test(version)
}

// A comparator for sort, negative when left is the older version.
export function compareVersions(left: string, right: string): number {
  const rightParts = readParts(right)
  for (const [index, part] of readParts(left).entries()) {
    const difference = part - (rightParts[index] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

export async function findPreviousVersion({
  run,
  name,
  below
}: VersionSearch): Promise<string | undefined> {
  const value = await viewPackage({ run, spec: name, field: 'versions' })
  // npm prints a single version as a string.
  const versions = [value]
    .flat()
    .filter(
      (version): version is string =>
        typeof version === 'string' && isReleaseVersion(version)
    )
  // WHY: an answer in another shape would read as a package without an
  // earlier release, and the check would pass without running.
  if (versions.length === 0) {
    throw new Error(
      `npm view ${name} versions printed no version: ${JSON.stringify(value)}`
    )
  }
  return versions
    .filter(version => compareVersions(version, below) < 0)
    .toSorted(compareVersions)
    .at(-1)
}
