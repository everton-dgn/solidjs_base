import assert from 'node:assert/strict'
import { mkdir, realpath, symlink } from 'node:fs/promises'
import path from 'node:path'
import { it } from 'node:test'

import * as v from 'valibot'

import { defineLintConfig, lint } from '../lint.ts'
import { createAppFixture } from '../testing/createAppFixture/index.ts'
import { lintFixture } from '../testing/lintFixture/index.ts'

const diagnosticSchema = v.object({ code: v.string(), filename: v.string() })
const reportSchema = v.object({ diagnostics: v.array(diagnosticSchema) })

const CONFIG = `
import { defineLintConfig } from '@evertondgn/solid-tooling/lint'
const lint = defineLintConfig({ root: import.meta.dirname, apps: ['packages/app', 'packages/site'] })
export default { lint: { ...lint, options: { typeAware: false, typeCheck: false } } }
`

// Each file breaks one rule that reads the path of the file.
const BROKEN_APP = {
  'src/components/atoms/Card/index.ts':
    "import type { List } from '@/components/organisms/List/index.ts'\n\nexport type Card = { list: List }\n",
  'src/components/atoms/Card/__tests__/Other.dom.test.ts':
    "import { expect, it } from 'vitest'\n\nit('adds', () => {\n  expect(1 + 1).toBe(2)\n})\n",
  'src/components/atoms/Tag/index.ts':
    "import type S from './tag.module.css'\n\nexport type Tag = typeof S\n",
  'src/routes/about/seo.ts':
    "import { TITLE } from './title.ts'\n\nexport const seo = { title: TITLE }\n",
  'src/helpers/report/index.ts':
    'export function report(value: string): void {\n  console.log(value)\n}\n'
}

const EXPECTED = [
  'architecture(layer-imports) src/components/atoms/Card/index.ts',
  'eslint(no-console) src/helpers/report/index.ts',
  'project(css-filename) src/components/atoms/Tag/index.ts',
  'project(seo-module) src/routes/about/seo.ts',
  'project(test-filename) src/components/atoms/Card/__tests__/Other.dom.test.ts'
]

const PATH_RULES = new Set(EXPECTED.map(line => line.split(' ')[0]))

function inFolder(folder: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(BROKEN_APP).map(([file, source]) => [
      `${folder}/${file}`,
      source
    ])
  )
}

function pathReports(stdout: string): string[] {
  return v
    .parse(reportSchema, JSON.parse(stdout))
    .diagnostics.filter(({ code }) => PATH_RULES.has(code))
    .map(({ code, filename }) => `${code} ${filename}`)
    .toSorted((a, b) => a.localeCompare(b))
}

it('checks each application of a monorepo from its root', context => {
  const { stdout } = lintFixture({
    context,
    config: CONFIG,
    sources: { ...inFolder('packages/app'), ...inFolder('packages/site') }
  })
  assert.deepEqual(
    pathReports(stdout),
    ['packages/app', 'packages/site']
      .flatMap(folder =>
        EXPECTED.map(line => line.replace(' src/', ` ${folder}/src/`))
      )
      .toSorted((a, b) => a.localeCompare(b))
  )
})

it('gives the same reports from the folder of the application', context => {
  const { stdout } = lintFixture({
    context,
    config: CONFIG,
    folder: 'packages/app',
    sources: { ...inFolder('packages/app'), ...inFolder('packages/site') }
  })
  assert.deepEqual(pathReports(stdout), EXPECTED)
})

it('reads the name of an application that starts with ! as a folder', context => {
  const report = 'src/helpers/report/index.ts'
  const { stdout } = lintFixture({
    context,
    config: CONFIG.replace("'packages/app', 'packages/site'", "'web', '!web'"),
    sources: {
      ...inFolder('web'),
      ...inFolder('!web'),
      'web/src/assets/icon.ts': BROKEN_APP[report],
      '!web/src/assets/icon.ts': BROKEN_APP[report]
    }
  })
  assert.deepEqual(
    pathReports(stdout),
    ['web', '!web']
      .flatMap(folder =>
        EXPECTED.map(line => line.replace(' src/', ` ${folder}/src/`))
      )
      .toSorted((a, b) => a.localeCompare(b))
  )
})

it('leaves the config file and the agent folders of each application out, as in its own folder', context => {
  const script =
    "import path from 'node:path'\n\nconsole.log(path.join('a', 'b'))\n"
  const { stdout } = lintFixture({
    context,
    config: CONFIG,
    sources: {
      'packages/app/src/App.tsx': 'export const APP = 1\n',
      'packages/site/src/App.tsx': 'export const APP = 1\n',
      'packages/app/src/helpers/report/index.ts': script,
      'packages/app/vite.config.ts':
        "import path from 'node:path'\n\nexport const root = path.join('a', 'b')\n",
      'packages/app/.agents/run.ts': script,
      'packages/app/.claude/run.ts': script
    }
  })
  const { diagnostics } = v.parse(reportSchema, JSON.parse(stdout))
  assert.deepEqual(
    [...new Set(diagnostics.map(({ filename }) => filename))],
    ['packages/app/src/helpers/report/index.ts']
  )
})

it('keeps the patterns of the root and repeats them for each application', async context => {
  const root = await createAppFixture({
    context,
    files: { 'apps/[web]/src/App.tsx': '' }
  })
  const config = defineLintConfig({ root, apps: ['.', './apps/[web]/'] })
  assert.deepEqual(config.ignorePatterns, [
    'public/**',
    'apps/[[]web[]]/public/**',
    'src/assets/**',
    'apps/[[]web[]]/src/assets/**',
    'src/@types/routes.d.ts',
    'apps/[[]web[]]/src/@types/routes.d.ts',
    'src/icon-collections.d.ts',
    'apps/[[]web[]]/src/icon-collections.d.ts',
    '.agents/**',
    'apps/[[]web[]]/.agents/**',
    '.claude/**',
    'apps/[[]web[]]/.claude/**'
  ])
  const files = config.overrides?.flatMap(override => override.files) ?? []
  const presetFiles = lint.overrides?.flatMap(override => override.files) ?? []
  assert.deepEqual(
    files.filter(file => !file.startsWith('apps/')),
    presetFiles
  )
  assert.deepEqual(
    files.filter(file => file.startsWith('apps/')),
    presetFiles
      .filter(file => /^(?:src|tooling)\//u.test(file))
      .map(file => `apps/[[]web[]]/${file}`)
  )
  assert.deepEqual(
    config.overrides?.map(({ rules }) => rules),
    lint.overrides?.map(({ rules }) => rules)
  )
})

it('refuses an application folder that would leave its files unchecked', async context => {
  const root = await createAppFixture({
    context,
    files: { 'packages/app/src/App.tsx': '' }
  })
  await mkdir(path.join(root, 'packages/empty'))
  for (const app of ['packages/ap', 'packages/empty', '..', '../app']) {
    assert.throws(() => defineLintConfig({ root, apps: [app] }), {
      message: `defineLintConfig: ${app} must be a folder inside root with a src/ folder.`
    })
  }
})

it('gives the rules the real folders when a symbolic link leads to them', async context => {
  const root = await createAppFixture({
    context,
    files: { 'monorepo/packages/app/src/App.tsx': '' }
  })
  await symlink(path.join(root, 'monorepo'), path.join(root, 'link'))
  const { settings } = defineLintConfig({
    root: path.join(root, 'link'),
    apps: ['packages/app']
  })
  const folder = await realpath(path.join(root, 'monorepo'))
  assert.deepEqual(settings?.['solid-tooling'], {
    appRoots: [folder, path.join(folder, 'packages/app')]
  })
})

it('loads the Paraglide plugin from the application that installs it', async context => {
  const plugin = 'packages/app/node_modules/@inlang/paraglide-js'
  const root = await createAppFixture({
    context,
    files: {
      'packages/app/src/App.tsx': '',
      'packages/site/src/App.tsx': '',
      [`${plugin}/package.json`]: JSON.stringify({
        name: '@inlang/paraglide-js',
        exports: { './eslint': './eslint.js' }
      }),
      [`${plugin}/eslint.js`]: ''
    }
  })
  const paraglide = (app: string) =>
    defineLintConfig({ root, apps: [app] }).jsPlugins?.filter(
      entry => typeof entry !== 'string' && entry.name === 'paraglide'
    )
  assert.deepEqual(paraglide('packages/site'), [])
  assert.deepEqual(paraglide('packages/app'), [
    {
      name: 'paraglide',
      specifier: await realpath(path.join(root, plugin, 'eslint.js'))
    }
  ])
})
