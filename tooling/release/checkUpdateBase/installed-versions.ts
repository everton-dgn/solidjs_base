import { readFile } from 'node:fs/promises'
import path from 'node:path'

import {
  parseJson,
  readFields,
  readManifest
} from '../mergePullRequest/json.ts'
import type { Manifest, RunCommand } from '../mergePullRequest/types.ts'
import { ICONS, RUNTIME, TOOLING } from './constants.ts'
import { viewPackage } from './view-package.ts'

type JsonRecord = Record<string, unknown>

// The package that a folder of node_modules holds: the declared name, or the
// package of an alias such as npm:@voidzero-dev/vite-plus-core@8.4.4001.
type ExpectedPackage = { name: string; version: string }

type ExpectedVersions = Map<string, ExpectedPackage>

type ReleaseRead = { run: RunCommand; version: string; app: string }

type InstalledCheck = { app: string; expected: ExpectedVersions }

type RecordView = { run: RunCommand; spec: string }

type Section = { manifest: JsonRecord; key: string; label: string }

type Declaration = { folder: string; spec: string }

const DECLARATION_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'overrides'
]
const ALIAS = 'npm:'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

async function readRecord(file: string): Promise<JsonRecord> {
  const value = parseJson({ text: await readFile(file, 'utf8'), label: file })
  if (!isRecord(value)) {
    throw new TypeError(`Unexpected ${file}: expected a JSON object.`)
  }
  return value
}

async function viewRecord({ run, spec }: RecordView): Promise<JsonRecord> {
  const view = await viewPackage({ run, spec })
  // npm 12 prints the manifest of one version in a list.
  const value: unknown =
    Array.isArray(view) && view.length === 1 ? view[0] : view
  if (!isRecord(value)) {
    throw new TypeError(`Unexpected npm view ${spec}: expected a JSON object.`)
  }
  return value
}

function readSection({ manifest, key, label }: Section): Manifest {
  const value = manifest[key]
  return value === undefined
    ? {}
    : readManifest({ value, label: `${label} ${key}` })
}

function readOptionalPeers(manifest: JsonRecord): Set<string> {
  const meta = manifest.peerDependenciesMeta
  if (!isRecord(meta)) return new Set()
  return new Set(
    Object.entries(meta)
      .filter(([, value]) => isRecord(value) && value.optional === true)
      .map(([name]) => name)
  )
}

async function readDeclaredNames(app: string): Promise<Set<string>> {
  const manifest = await readRecord(path.join(app, 'package.json'))
  return new Set(
    DECLARATION_FIELDS.flatMap(field => {
      const section = manifest[field]
      return isRecord(section) ? Object.keys(section) : []
    })
  )
}

function expectPackage({ folder, spec }: Declaration): ExpectedPackage {
  if (!spec.startsWith(ALIAS)) return { name: folder, version: spec }
  const separator = spec.lastIndexOf('@')
  return {
    name: spec.slice(ALIAS.length, separator),
    version: spec.slice(separator + 1)
  }
}

async function readInstalled(file: string): Promise<string | undefined> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if (isMissingFile(error)) return undefined
    throw error
  }
  const fields = readFields({
    value: parseJson({ text, label: file }),
    label: file
  })
  return `${fields.string('name')}@${fields.string('version')}`
}

// The versions that the update-base command of the release installs: the
// overrides and the required peers always, and the other versions it lists
// when the application declares the package.
export async function readExpectedVersions({
  run,
  version,
  app
}: ReleaseRead): Promise<ExpectedVersions> {
  const [tooling, runtime, declared] = await Promise.all([
    viewRecord({ run, spec: `${TOOLING}@${version}` }),
    viewRecord({ run, spec: `${RUNTIME}@${version}` }),
    readDeclaredNames(app)
  ])
  const label = `${TOOLING}@${version}`
  const { solidBase } = tooling
  if (!isRecord(solidBase)) {
    throw new TypeError(`${label} has no solidBase object.`)
  }
  const optional = readOptionalPeers(tooling)
  const peers = Object.entries(
    readSection({ manifest: tooling, key: 'peerDependencies', label })
  )
  const chosen = [
    ...Object.entries(
      readSection({ manifest: solidBase, key: 'dependencies', label })
    ),
    ...peers.filter(([name]) => optional.has(name))
  ].filter(([name]) => declared.has(name))
  const versions = {
    ...Object.fromEntries(chosen),
    ...readSection({
      manifest: runtime,
      key: 'peerDependencies',
      label: `${RUNTIME}@${version}`
    }),
    ...Object.fromEntries(peers.filter(([name]) => !optional.has(name))),
    ...readSection({ manifest: solidBase, key: 'overrides', label }),
    [TOOLING]: version,
    [RUNTIME]: version,
    [ICONS]: version
  }
  return new Map(
    Object.entries(versions).map(([folder, spec]) => [
      folder,
      expectPackage({ folder, spec })
    ])
  )
}

export async function findMismatches({
  app,
  expected
}: InstalledCheck): Promise<string[]> {
  const mismatches: string[] = []
  for (const [folder, { name, version }] of expected) {
    const wanted = `${name}@${version}`
    const installed = await readInstalled(
      path.join(app, 'node_modules', folder, 'package.json')
    )
    if (installed !== wanted) {
      mismatches.push(
        `node_modules/${folder} has ${installed ?? 'no package'}, not ${wanted}`
      )
    }
  }
  return mismatches
}
