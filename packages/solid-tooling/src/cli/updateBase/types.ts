type Dependencies = { dependencies: Versions; peerDependencies: Versions }

export type Versions = Record<string, string>

// node: the range of the Node versions that the release supports.
// dependencies: the tested versions of the packages that only an application
// declares.
export type Release = {
  version: string
  node: string
  dependencies: Versions
  overrides: Versions
  tooling: Dependencies
  runtime: Dependencies
}

// start, end: the place of the spec in the text of the file.
export type Declaration = {
  name: string
  spec: string
  start: number
  end: number
}

// patches: the keys of patchedDependencies, as name@version.
export type DeclarationFile = {
  file: string
  text: string
  dependencies: Declaration[]
  overrides: Declaration[]
  patches: string[]
  isWorkspace: boolean
}

export type Change = {
  file: string
  name: string
  from: string
  to: string
  start: number
  end: number
}

// outdated: the packages installed in another version than the tested one.
// blockers: what the command cannot change and the installation depends on.
export type UpdatePlan = {
  changes: Change[]
  outdated: string[]
  blockers: string[]
}
