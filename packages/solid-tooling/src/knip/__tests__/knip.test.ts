import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { execPath } from 'node:process'
import { it, type TestContext } from 'node:test'
import { promisify } from 'node:util'

import * as v from 'valibot'

import { createAppFixture } from '../../testing/createAppFixture/index.ts'

type Summary = v.InferOutput<typeof summarySchema>

type ConfigQuery = {
  root: string
  options?: Record<string, unknown>
}

const PRESET = new URL('../../../dist/knip.mjs', import.meta.url).href
const PAGE = 'export default function Page() { return null }\n'
const HANDLER = 'export function GET() { return new Response() }\n'
const FULL_APP = {
  'src/entry-server.tsx': PAGE,
  'src/entry-client.tsx': PAGE,
  'src/middleware/index.ts': HANDLER,
  'paraglide/runtime.js': 'export {}\n',
  'env.ts': 'export {}\n',
  'src/routes/index.tsx': PAGE,
  'src/routes/health.ts': HANDLER,
  'src/tests/fixtures/routes/index.tsx': PAGE,
  'src/tests/fixtures/e2e/routes/probe.tsx': PAGE,
  'tooling/script.ts': 'export {}\n'
}
const BARE_APP = { 'src/routes/index.tsx': PAGE }
const exec = promisify(execFile)

const strings = v.array(v.string())
const summarySchema = v.object({
  entry: strings,
  project: strings,
  'filesystem-routing': v.literal(false),
  ignoreBinaries: v.optional(strings),
  ignoreDependencies: v.optional(strings),
  ignoreIssues: v.record(v.string(), strings),
  exclude: v.optional(strings),
  treatConfigHintsAsErrors: v.literal(true)
})

// The child runs from the application root, so the routing package can only
// come from the compiled module.
async function readConfig({
  root,
  options = {}
}: ConfigQuery): Promise<Summary> {
  const script = `
const { defineKnipConfig } = await import(${JSON.stringify(PRESET)})
const options = { root: ${JSON.stringify(root)}, ...${JSON.stringify(options)} }
process.stdout.write(JSON.stringify(await defineKnipConfig(options)()))
`
  const { stdout } = await exec(
    execPath,
    ['--input-type=module', '--eval', script],
    { cwd: root }
  )
  return v.parse(summarySchema, JSON.parse(stdout))
}

function createApp(context: TestContext): Promise<string> {
  return createAppFixture({ context, files: FULL_APP })
}

it('lists the convention entries, the routes and the fixture routes', async context => {
  const config = await readConfig({ root: await createApp(context) })
  assert.deepEqual(config.entry.toSorted(), [
    'env.ts!',
    'paraglide/runtime.js!',
    'src/entry-client.tsx!',
    'src/entry-server.tsx!',
    'src/middleware/index.ts!',
    'src/routes/health.ts!',
    'src/routes/index.tsx!',
    'src/tests/fixtures/e2e/routes/probe.tsx',
    'src/tests/fixtures/routes/index.tsx'
  ])
  assert.ok(config.project.includes('tooling/**/*.ts'))
})

it('lists only the routes with the extensions of the routing plugin', async context => {
  const root = await createApp(context)
  const { entry } = await readConfig({
    root,
    options: { routeExtensions: ['tsx'] }
  })
  assert.ok(entry.includes('src/routes/index.tsx!'))
  assert.ok(entry.includes('src/tests/fixtures/e2e/routes/probe.tsx'))
  assert.ok(!entry.includes('src/routes/health.ts!'))
})

it('gives the folder of a dynamic route to Knip as a literal path', async context => {
  const root = await createAppFixture({
    context,
    files: { 'src/routes/(base)/[id]/index.tsx': PAGE }
  })
  const config = await readConfig({ root })
  assert.ok(
    config.entry.includes('src/routes/[(]base[)]/[[]id[]]/index.tsx!'),
    config.entry.join('\n')
  )
})

it('leaves the Solid entries to Knip when vite.config.ts imports solid() statically', async context => {
  const config = await readConfig({
    root: await createApp(context),
    options: { solidPluginImport: 'static' }
  })
  assert.ok(config.entry.includes('paraglide/runtime.js!'))
  for (const entry of [
    'src/entry-server.tsx!',
    'src/entry-client.tsx!',
    'src/middleware/index.ts!',
    'env.ts!'
  ]) {
    assert.ok(!config.entry.includes(entry), entry)
  }
})

it('leaves out the defaults the application does not have', async context => {
  const root = await createAppFixture({ context, files: BARE_APP })
  const config = await readConfig({ root })
  assert.deepEqual(config.entry, ['src/routes/index.tsx!'])
  assert.deepEqual(config.project, [
    'src/**/*.{ts,tsx}!',
    '!src/tests/**!',
    '!src/**/__tests__/**!',
    '!src/**/*.test.{ts,tsx}!'
  ])
  assert.equal(config.ignoreBinaries, undefined)
  assert.deepEqual(config.ignoreDependencies, [
    '@vitest/coverage-v8',
    'happy-dom',
    '@testing-library/jest-dom'
  ])
  assert.equal(config.exclude, undefined)
})

it('ignores unlisted dependencies only in the config file and the icon declarations', async context => {
  const root = await createAppFixture({ context, files: BARE_APP })
  const config = await readConfig({ root })
  assert.deepEqual(config.ignoreIssues, {
    'tooling/knip.ts': ['unlisted'],
    'src/icon-collections.d.ts': ['unlisted']
  })
  const moved = await readConfig({ root, options: { configFile: 'knip.ts' } })
  assert.deepEqual(moved.ignoreIssues, {
    'knip.ts': ['unlisted'],
    'src/icon-collections.d.ts': ['unlisted']
  })
})

it('ignores the icon imports and the Iconify collections of an application', async context => {
  const root = await createAppFixture({
    context,
    files: {
      'package.json': JSON.stringify({
        devDependencies: { '@iconify-json/hugeicons': '*' }
      }),
      'src/routes/index.tsx': `import IconGithub from 'icon:hugeicons/github'\n${PAGE}`
    }
  })
  const config = await readConfig({ root })
  assert.deepEqual(config.ignoreDependencies, [
    '@vitest/coverage-v8',
    'happy-dom',
    '@testing-library/jest-dom',
    'icon',
    '^@iconify-json/'
  ])
})

it('ignores the Solid diagnostics package only when the application declares it', async context => {
  const [declared, bare] = await Promise.all([
    createAppFixture({
      context,
      files: {
        ...BARE_APP,
        'package.json': JSON.stringify({
          devDependencies: { '@solidjs/diagnostics': '*' }
        })
      }
    }),
    createAppFixture({ context, files: BARE_APP })
  ])
  const options = { packagedTestTools: false }
  const [withPackage, withoutPackage] = await Promise.all([
    readConfig({ root: declared, options }),
    readConfig({ root: bare, options })
  ])
  assert.deepEqual(withPackage.ignoreDependencies, ['@solidjs/diagnostics'])
  assert.deepEqual(withoutPackage.ignoreDependencies, [])
})

it('keeps application-owned test dependencies visible to Knip', async context => {
  const root = await createAppFixture({ context, files: BARE_APP })
  const config = await readConfig({
    root,
    options: { packagedTestTools: false }
  })
  assert.deepEqual(config.ignoreDependencies, [])
})

it('adds the application settings without repeating entries', async context => {
  const config = await readConfig({
    root: await createApp(context),
    options: {
      entry: ['src/entry-server.tsx!', 'src/api/index.ts!'],
      ignoreBinaries: ['kingfisher'],
      ignoreDependencies: ['server-only'],
      ignoreIssues: {
        'tooling/knip.ts': ['exports'],
        'src/a.test.ts': ['unlisted']
      },
      exclude: ['catalogReferences']
    }
  })
  assert.equal(
    config.entry.filter(entry => entry === 'src/entry-server.tsx!').length,
    1
  )
  assert.ok(config.entry.includes('src/api/index.ts!'))
  assert.deepEqual(config.ignoreBinaries, ['kingfisher'])
  assert.deepEqual(config.ignoreDependencies, [
    '@vitest/coverage-v8',
    'happy-dom',
    '@testing-library/jest-dom',
    'server-only'
  ])
  assert.deepEqual(config.ignoreIssues, {
    'tooling/knip.ts': ['exports', 'unlisted'],
    'src/a.test.ts': ['unlisted'],
    'src/icon-collections.d.ts': ['unlisted']
  })
  assert.deepEqual(config.exclude, ['catalogReferences'])
})
