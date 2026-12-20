/* oxlint-disable node/no-sync -- The scenario owns the temporary application and reads it between awaited commands. */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { env } from 'node:process'

import * as v from 'valibot'

import type { run as runCommand } from './scenario-process.ts'

type Scenario = { app: string; deadline: number; run: typeof runCommand }

const NEXT_VERSION = '99.0.0'
const NEXT_VITE_PLUS = '98.0.0'
const EXECUTABLE = 0o755
const PUBLISHED = ['solid-tooling', 'solid-runtime']
const versionsSchema = v.record(v.string(), v.string())
const installedSchema = v.looseObject({
  name: v.string(),
  peerDependencies: versionsSchema
})

// The registry answers with the manifests of the packed packages, so the
// command reads the fields that the tarball really carries.
function publishNextVersion(app: string): string {
  const bin = path.join(path.dirname(app), 'registry')
  const manifests = PUBLISHED.map(folder => {
    const source = readFileSync(
      path.join(app, 'node_modules/@evertondgn', folder, 'package.json'),
      'utf8'
    )
    const manifest = v.parse(installedSchema, JSON.parse(source))
    if (manifest.peerDependencies['vite-plus'] !== undefined) {
      manifest.peerDependencies['vite-plus'] = NEXT_VITE_PLUS
    }
    return [manifest.name, { ...manifest, version: NEXT_VERSION }]
  })
  mkdirSync(bin)
  writeFileSync(
    path.join(bin, 'npm'),
    `#!/usr/bin/env node
const manifests = ${JSON.stringify(Object.fromEntries(manifests))}
const spec = process.argv[3]
console.log(JSON.stringify(manifests[spec.slice(0, spec.lastIndexOf('@'))]))
`,
    { mode: EXECUTABLE }
  )
  return bin
}

export async function checkUpdateBase({
  app,
  deadline,
  run
}: Scenario): Promise<void> {
  const file = path.join(app, 'package.json')
  const manifest = readFileSync(file, 'utf8')
  const current = /"vite-plus":\s*"(?<version>[^"]+)"/u.exec(manifest)?.groups
  const output = await run({
    deadline,
    cwd: app,
    args: ['run', 'update-base', '--dry-run'],
    variables: {
      PATH: `${publishNextVersion(app)}${path.delimiter}${env.PATH ?? ''}`
    }
  })
  assert.match(output, new RegExp(`Solid Base ${NEXT_VERSION}`, 'u'))
  assert.ok(current?.version)
  assert.ok(
    output.includes(
      `package.json  vite-plus  ${current.version} -> ${NEXT_VITE_PLUS}`
    ),
    output
  )
  // The application of the scenario installs the packages from files.
  assert.match(output, /solid-tooling is declared as .+\.tgz/u)
  assert.equal(readFileSync(file, 'utf8'), manifest)
}
