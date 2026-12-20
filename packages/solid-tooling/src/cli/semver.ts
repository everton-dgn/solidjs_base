import { createRequire } from 'node:module'

type RangePredicate = (version: string, range: string) => boolean
type VersionComparison = (version: string, other: string) => boolean
type VersionParser = (version: string) => string | null
type RangeParser = (range: string) => string | null
type VersionRange = { version: string; range: string }
type VersionPair = { version: string; other: string }

// WHY: semver ships CommonJS without type declarations, and the package does
// not add @types/semver for four functions, so the guards type the exports.
const load = createRequire(import.meta.url)
const testRange: unknown = load('semver/functions/satisfies.js')
const testOrder: unknown = load('semver/functions/lt.js')
const parseVersion: unknown = load('semver/functions/valid.js')
const parseRange: unknown = load('semver/ranges/valid.js')

function isRangePredicate(value: unknown): value is RangePredicate {
  return typeof value === 'function'
}
function isVersionComparison(value: unknown): value is VersionComparison {
  return typeof value === 'function'
}
function isVersionParser(value: unknown): value is VersionParser {
  return typeof value === 'function'
}

function isRangeParser(value: unknown): value is RangeParser {
  return typeof value === 'function'
}

export function satisfies({ version, range }: VersionRange): boolean {
  if (!isRangePredicate(testRange)) {
    throw new Error('Invalid semver installation')
  }
  return testRange(version, range)
}

export function isOlder({ version, other }: VersionPair): boolean {
  if (!isVersionComparison(testOrder)) {
    throw new Error('Invalid semver installation')
  }
  return testOrder(version, other)
}

export function isExactVersion(version: string): boolean {
  if (!isVersionParser(parseVersion)) {
    throw new Error('Invalid semver installation')
  }
  return parseVersion(version) === version
}

export function isRange(range: string): boolean {
  if (!isRangeParser(parseRange)) {
    throw new Error('Invalid semver installation')
  }
  return parseRange(range) !== null
}
