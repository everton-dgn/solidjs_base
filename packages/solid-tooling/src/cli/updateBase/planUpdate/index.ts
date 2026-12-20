import { isExactVersion, isOlder, isRange, satisfies } from '../../semver.ts'
import { ICONS, RUNTIME, TOOLING } from '../constants.ts'
import type {
  Change,
  Declaration,
  DeclarationFile,
  Release,
  UpdatePlan,
  Versions
} from '../types.ts'
import { UpdateError } from '../UpdateError/index.ts'

type PlanInput = {
  release: Release
  files: DeclarationFile[]
  installed: Map<string, string | undefined>
  node: string
  // The folder of the shared installation, when the application is in one.
  installRoot: string | undefined
}
type DeclarationInput = Pick<PlanInput, 'files' | 'installed'> & {
  targets: Versions
}
type PatchedRelease = Pick<PlanInput, 'release'> & { targets: Versions }
type EnvironmentInput = PlanInput & PatchedRelease
type DeclarationRequest = {
  declaration: Declaration
  target: string
  current: string | undefined
}
type BlockedDeclaration = { file: string; declaration: Declaration }
type DependencyInput = DeclarationInput & { overridden: Set<string> }
type VersionPair = { spec: string; target: string }
type Patch = { file: string; patch: string; versions: Versions }

// The tools the application imports and the package also runs. With another
// version here, the installation would hold two copies.
const SHARED_TOOLS = [
  '@playwright/test',
  'playwright',
  'lefthook',
  'filesystem-routing'
]
const ALIAS = 'npm:'
const REFERENCE = '$'
const TAG = /^[a-z][\w.-]*$/iu

function versionOf(spec: string): string {
  return spec.startsWith(ALIAS) ? spec.slice(spec.lastIndexOf('@') + 1) : spec
}

// The package of an alias, whose name is the one that a patch carries.
function aliasedName(spec: string): string {
  return spec.slice(ALIAS.length, spec.lastIndexOf('@'))
}

// The package that an override such as "parent>vitest@5" selects.
function selectedName(name: string): string {
  const last = name.slice(name.lastIndexOf('>') + 1)
  const separator = last.lastIndexOf('@')
  return separator > 0 ? last.slice(0, separator) : last
}

// A range or a tag of the registry, or the same alias, which the command can
// replace by a version. A catalog, a workspace, a file, a Git address and the
// alias of another package are choices of the application.
function isReplaceable({ spec, target }: VersionPair): boolean {
  if (!spec.startsWith(ALIAS)) return isRange(spec) || TAG.test(spec)
  return target.startsWith(ALIAS) && aliasedName(spec) === aliasedName(target)
}

// The version that a release lists, which the command writes as it is.
function isPublished(spec: string): boolean {
  return isExactVersion(versionOf(spec)) && !/["'\\\s]/u.test(spec)
}

function acceptsTarget({ declaration, target }: DeclarationRequest): boolean {
  const { spec } = declaration
  if (spec === target) return true
  const isPlain = !spec.startsWith(ALIAS) && !target.startsWith(ALIAS)
  return isPlain && satisfies({ version: target, range: spec })
}

// A dependency that is installed in the tested version and whose declaration
// accepts it stays as the application wrote it.
function isAligned(request: DeclarationRequest): boolean {
  const { declaration, target, current } = request
  if (current !== versionOf(target)) return false
  const { spec } = declaration
  return isReplaceable({ spec, target }) ? acceptsTarget(request) : true
}

function describeBlocked({ file, declaration }: BlockedDeclaration): string {
  const { name, spec } = declaration
  return `${file}: ${name} is declared as ${spec}, which this command does not replace. Raise its version by hand.`
}

function describeSelector({ file, declaration }: BlockedDeclaration): string {
  const { name } = declaration
  return `${file}: the override ${name} applies to some installations of ${selectedName(name)}. Write the version there.`
}

function planDependencies({
  files,
  installed,
  targets,
  overridden
}: DependencyInput): UpdatePlan {
  const plan: UpdatePlan = { changes: [], outdated: [], blockers: [] }
  const outdated = new Set<string>()
  for (const { file, dependencies } of files) {
    for (const declaration of dependencies) {
      const { name, spec, start, end } = declaration
      const target = targets[name]
      if (target === undefined) continue
      const current = installed.get(name)
      if (current !== versionOf(target)) outdated.add(name)
      // npm refuses a dependency and an override of a package that differ.
      const isPaired = overridden.has(name) && isReplaceable({ spec, target })
      if (!isPaired && isAligned({ declaration, target, current })) continue
      if (!isReplaceable({ spec, target })) {
        plan.blockers.push(describeBlocked({ file, declaration }))
      } else if (spec !== target) {
        plan.changes.push({ file, name, from: spec, to: target, start, end })
      }
    }
  }
  return { ...plan, outdated: [...outdated] }
}

function planOverrides({
  files,
  targets
}: Omit<DeclarationInput, 'installed'>): Omit<UpdatePlan, 'outdated'> {
  const changes: Change[] = []
  const blockers: string[] = []
  for (const { file, overrides } of files) {
    for (const declaration of overrides) {
      const { name, spec, start, end } = declaration
      const selected = selectedName(name)
      const target = targets[selected]
      // npm takes "$name" as the version of the dependency with that name.
      const value = spec.startsWith(REFERENCE) ? targets[spec.slice(1)] : spec
      if (target === undefined || value === target) continue
      if (selected !== name) {
        blockers.push(describeSelector({ file, declaration }))
      } else if (isReplaceable({ spec, target })) {
        changes.push({ file, name, from: spec, to: target, start, end })
      } else blockers.push(describeBlocked({ file, declaration }))
    }
  }
  return { changes, blockers }
}

function describePatch({ file, patch, versions }: Patch): string[] {
  const separator = patch.lastIndexOf('@')
  const name = patch.slice(0, separator)
  const target = versions[name]
  if (separator <= 0 || target === undefined) return []
  if (satisfies({ version: target, range: patch.slice(separator + 1) })) {
    return []
  }
  return [
    `${file}: the patch of ${patch} does not apply to ${name} ${target}, which this release installs. Replace the patch and its key, or remove both.`
  ]
}

// Every version that the release installs, by the name that a patch uses.
function patchableVersions({ release, targets }: PatchedRelease): Versions {
  const versions: Versions = {
    ...release.tooling.dependencies,
    ...release.runtime.dependencies
  }
  for (const [name, spec] of Object.entries(targets)) {
    const version = versionOf(spec)
    versions[name] = version
    if (spec.startsWith(ALIAS)) versions[aliasedName(spec)] = version
  }
  return versions
}

function planEnvironment({
  release,
  files,
  node,
  installRoot,
  targets
}: EnvironmentInput): string[] {
  const versions = patchableVersions({ release, targets })
  const blockers = files.flatMap(({ file, patches }) =>
    patches.flatMap(patch => describePatch({ file, patch, versions }))
  )
  if (!satisfies({ version: node, range: release.node })) {
    blockers.push(
      `This release needs Node ${release.node}, and the command runs on ${node}. Raise engines.node and devEngines.runtime.version first.`
    )
  }
  if (installRoot !== undefined) {
    blockers.push(
      `The overrides of ${installRoot} also apply to the other applications of the workspace. Make the changes by hand in all of them, then install there.`
    )
  }
  return blockers
}

function testedVersions({
  version,
  dependencies,
  overrides,
  tooling,
  runtime
}: Release): Versions {
  const solid = runtime.peerDependencies['@solidjs/web']
  if (solid === undefined) {
    throw new UpdateError(
      `${RUNTIME}@${version} declares no @solidjs/web peer.`
    )
  }
  const versions: Versions = {
    ...Object.fromEntries(
      SHARED_TOOLS.flatMap(name => {
        const tool = tooling.dependencies[name]
        return tool === undefined ? [] : [[name, tool]]
      })
    ),
    ...dependencies,
    ...tooling.peerDependencies,
    ...runtime.peerDependencies,
    ...overrides,
    '@solidjs/diagnostics': solid,
    [TOOLING]: version,
    [RUNTIME]: version,
    [ICONS]: version
  }
  for (const [name, spec] of Object.entries(versions)) {
    if (isPublished(spec)) continue
    throw new UpdateError(
      `${TOOLING}@${version} lists ${name} at ${spec}, which is not an exact version.`
    )
  }
  return versions
}

export function planUpdate(input: PlanInput): UpdatePlan {
  const { release, files, installed } = input
  const targets = testedVersions(release)
  const overrides = planOverrides({ files, targets })
  const dependencies = planDependencies({
    files,
    installed,
    targets,
    overridden: new Set(overrides.changes.map(({ name }) => name))
  })
  const changes = [...dependencies.changes, ...overrides.changes]
  const { outdated } = dependencies
  if (changes.length + outdated.length === 0) {
    return { changes, outdated, blockers: overrides.blockers }
  }
  return {
    changes,
    outdated,
    blockers: [
      ...dependencies.blockers,
      ...overrides.blockers,
      ...planEnvironment({ ...input, targets })
    ]
  }
}

export function assertNotOlder({ release, installed }: PlanInput): void {
  for (const name of [TOOLING, RUNTIME, ICONS]) {
    const current = installed.get(name)
    if (current && isOlder({ version: release.version, other: current })) {
      throw new UpdateError(
        `${name} ${current} is installed, which is newer than ${release.version}.`
      )
    }
  }
}
