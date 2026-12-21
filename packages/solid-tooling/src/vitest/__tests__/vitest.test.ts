import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import {
  access,
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { env, execPath } from 'node:process'
import { it, type TestContext } from 'node:test'
import { promisify } from 'node:util'

import * as v from 'valibot'

type RootOptions = { hasI18n?: boolean; settings?: string }
type SummaryRun = { root: string; options?: Record<string, string> }
type ResolveOptions = { root: string; ids: string[]; sourcePackages?: string[] }
type InstallOptions = { context: TestContext; folder: string; name: string }
type JsxExports = { solid: string } & Record<string, string>
type JsxPackageOptions = { folder: string; name: string; exports: JsxExports }

const PRESET = new URL('../../../dist/vitest.mjs', import.meta.url).href
const VITE = import.meta.resolve('vite-plus')
const RUNTIME = '@evertondgn/solid-runtime'
const SETTINGS = JSON.stringify({ baseLocale: 'en', locales: ['en', 'pt'] })
const exec = promisify(execFile)

// The config holds plugins and a browser provider, which JSON cannot carry, so
// a child process reports only the fields the tests check.
const summaryScript = ({ root, options = {} }: SummaryRun): string => `
const { solidTest } = await import(${JSON.stringify(PRESET)})
const plugins = () => [{ name: 'component' }]
const config = solidTest({ ...${JSON.stringify(options)}, root: ${JSON.stringify(root)}, plugins })
const [node, dom, browser] = config.projects
const [stubs] = node.plugins
const ids = ['server-only', 'virtual:file-routes', 'virtual:solid-server-function-handler']
process.stdout.write(JSON.stringify({
  names: config.projects.map(project => project.test.name.label),
  stubs: ids.map(id => stubs.load(stubs.resolveId(id))),
  unknown: ['some-package', 'constructor', 'toString'].map(id => stubs.resolveId(id) ?? null),
  sharesPlugins: dom.plugins[0] === browser.plugins[0],
  setupFiles: browser.test.setupFiles,
  paraglide: browser.resolve?.alias[0].replacement ?? null,
  redirects: node.plugins.find(plugin => plugin.name === 'solid-app:locale').load('\\0solid-app:locale-request').includes('export { shouldRedirect,'),
  env: config.env,
  domUrl: dom.test.environmentOptions.happyDOM.url,
  locale: browser.test.browser.provider.options.contextOptions.locale
}))
`

const resolveScript = ({
  root,
  ids,
  sourcePackages
}: ResolveOptions): string => `
const { solidTest } = await import(${JSON.stringify(PRESET)})
const config = solidTest({
  root: ${JSON.stringify(root)},
  plugins: () => [],
  sourcePackages: ${JSON.stringify(sourcePackages)}
})
const [node] = config.projects
const resolver = node.plugins.find(plugin => plugin.name === 'solid-tooling:source-packages')
const ids = ${JSON.stringify(ids)}
process.stdout.write(JSON.stringify(await Promise.all(ids.map(id => resolver.resolveId(id)))))
`

const resolvedSchema = v.array(v.nullable(v.string()))
const jsxResolutionSchema = v.object({
  vite: v.array(v.string()),
  preset: v.array(v.string())
})

// The exports of packages that publish their source under the solid
// condition, each with a JavaScript build in dist/index.js for an import.
const JSX_PACKAGES: Record<string, JsxExports> = {
  // The router publishes its build as the default.
  'default-lib': { solid: './dist/index.jsx', default: './dist/index.js' },
  'import-lib': { solid: './dist/index.jsx', import: './dist/index.js' },
  'dual-lib': {
    solid: './dist/index.jsx',
    import: './dist/index.js',
    require: './dist/index.cjs'
  },
  'tsx-lib': { solid: './dist/index.tsx', default: './dist/index.js' },
  // A JavaScript file under the condition that imports the source.
  'wrapper-lib': { solid: './dist/solid.js', default: './dist/index.js' }
}
// A tsconfig alias into one of the packages, which stays as Vite resolves it.
const JSX_ALIAS = 'aliased-lib'
const JSX_ALIAS_TARGET = 'node_modules/default-lib/dist/index.jsx'
// A workspace package outside node_modules, reached by a link.
const LINKED_JSX_PACKAGE = 'linked-lib'
// A package with a named package.json inside its build folder.
const NESTED_JSX_PACKAGE = 'nested-lib'
// A package without a build, whose file stays so the error names it.
const SOLID_ONLY_PACKAGE = 'solid-only-lib'
// A tsconfig alias into the source of the package of the same name, which gives
// way to the build of that package.
const SELF_ALIAS = 'self-aliased-lib'
const SELF_ALIAS_TARGET = 'node_modules/self-aliased-lib/dist/index.jsx'
// A package with the solid condition in its root entry and another condition of
// the tsconfig in a subpath, which stays.
const CONDITION_PACKAGE = 'condition-lib'
const CONDITION_SUBPATH = `${CONDITION_PACKAGE}/data`
const JSX_NAMES = [
  ...Object.keys(JSX_PACKAGES),
  LINKED_JSX_PACKAGE,
  NESTED_JSX_PACKAGE,
  SOLID_ONLY_PACKAGE,
  SELF_ALIAS,
  CONDITION_SUBPATH,
  JSX_ALIAS
]
const JSX_BUILD: JsxExports = {
  solid: './dist/index.jsx',
  default: './dist/index.js'
}

// A Vite server applies the tsconfig of the root, which plugin hooks alone do
// not, so the script resolves through one without plugins and with those of
// the node project.
const jsxScript = (root: string): string => `
const { createServer } = await import(${JSON.stringify(VITE)})
const { solidTest } = await import(${JSON.stringify(PRESET)})
const [node] = solidTest({ root: ${JSON.stringify(root)}, plugins: () => [] }).projects
async function resolve(plugins) {
  const server = await createServer({
    root: ${JSON.stringify(root)},
    configFile: false,
    logLevel: 'silent',
    resolve: { tsconfigPaths: true },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false },
    plugins
  })
  const importer = ${JSON.stringify(path.join(root, 'src/entry.ts'))}
  const ids = []
  for (const name of ${JSON.stringify(JSX_NAMES)}) {
    ids.push((await server.environments.ssr.pluginContainer.resolveId(name, importer)).id)
  }
  await server.close()
  return ids
}
process.stdout.write(JSON.stringify({ vite: await resolve([]), preset: await resolve(node.plugins) }))
`

const summarySchema = v.object({
  names: v.array(v.string()),
  stubs: v.array(v.string()),
  unknown: v.array(v.null()),
  sharesPlugins: v.boolean(),
  setupFiles: v.array(v.string()),
  paraglide: v.nullable(v.string()),
  redirects: v.boolean(),
  env: v.record(v.string(), v.string()),
  domUrl: v.string(),
  locale: v.string()
})

// The browser setup resets the Paraglide locale, so the preset adds it only
// when the application has the Paraglide settings.
async function createRoot(
  context: TestContext,
  { hasI18n = true, settings = SETTINGS }: RootOptions = {}
): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'solid-test-root-'))
  // Sandbox created by this test: removing it directly is the right cleanup.
  context.after(() => rm(root, { recursive: true, force: true }))
  if (hasI18n) {
    await mkdir(path.join(root, 'project.inlang'))
    await writeFile(path.join(root, 'project.inlang/settings.json'), settings)
  }
  return root
}

// The package folder sits outside node_modules and is reached by a link, as
// with a workspace or Bun's isolated linker. Returns the real path of its
// source file.
async function installSourcePackage({
  context,
  folder,
  name
}: InstallOptions): Promise<string> {
  const store = await mkdtemp(path.join(tmpdir(), 'solid-test-package-'))
  // Sandbox created by this test: removing it directly is the right cleanup.
  context.after(() => rm(store, { recursive: true, force: true }))
  await mkdir(path.join(store, 'src'))
  await writeFile(path.join(store, 'src/headers.ts'), 'export {}\n')
  await writeFile(path.join(store, 'src/constants.js'), 'export {}\n')
  await writeFile(
    path.join(store, 'package.json'),
    JSON.stringify({
      name,
      exports: {
        './headers': { solid: './src/headers.ts' },
        './constants': { default: './src/constants.js' },
        './nested': {
          solid: { import: './src/headers.ts' },
          default: './src/constants.js'
        }
      }
    })
  )
  const link = path.join(folder, 'node_modules', name)
  await mkdir(path.dirname(link), { recursive: true })
  await symlink(store, link)
  return realpath(path.join(store, 'src/headers.ts'))
}

async function resolveIds(options: ResolveOptions) {
  const { stdout } = await exec(execPath, [
    '--input-type=module',
    '--eval',
    resolveScript(options)
  ])
  return v.parse(resolvedSchema, JSON.parse(stdout))
}

async function writeJsxPackage({ folder, name, exports }: JsxPackageOptions) {
  await mkdir(path.join(folder, 'dist'), { recursive: true })
  await writeFile(
    path.join(folder, 'package.json'),
    JSON.stringify({ name, type: 'module', exports: { '.': exports } })
  )
  for (const file of Object.values(exports)) {
    await writeFile(path.join(folder, file), 'export const view = null\n')
  }
}

// Installs the packages of JSX_NAMES with a tsconfig that adds the solid
// condition, and returns the file of the solid condition and the build of each
// package.
async function installJsxPackages(root: string) {
  await mkdir(path.join(root, 'src'))
  await writeFile(path.join(root, 'src/entry.ts'), 'export {}\n')
  await writeFile(
    path.join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        customConditions: ['solid', 'fixture'],
        paths: {
          [JSX_ALIAS]: [`./${JSX_ALIAS_TARGET}`],
          [SELF_ALIAS]: [`./${SELF_ALIAS_TARGET}`]
        }
      },
      include: ['src']
    })
  )
  const source: string[] = []
  const build: string[] = []
  for (const [name, exports] of Object.entries(JSX_PACKAGES)) {
    const folder = path.join(root, 'node_modules', name)
    await writeJsxPackage({ folder, name, exports })
    source.push(await realpath(path.join(folder, exports.solid)))
    build.push(await realpath(path.join(folder, 'dist/index.js')))
  }
  const linked = path.join(root, 'packages', LINKED_JSX_PACKAGE)
  await writeJsxPackage({
    folder: linked,
    name: LINKED_JSX_PACKAGE,
    exports: JSX_BUILD
  })
  await symlink(linked, path.join(root, 'node_modules', LINKED_JSX_PACKAGE))
  source.push(await realpath(path.join(linked, 'dist/index.jsx')))
  build.push(await realpath(path.join(linked, 'dist/index.js')))
  const nested = path.join(root, 'node_modules', NESTED_JSX_PACKAGE)
  await writeJsxPackage({
    folder: nested,
    name: NESTED_JSX_PACKAGE,
    exports: JSX_BUILD
  })
  await writeFile(
    path.join(nested, 'dist/package.json'),
    JSON.stringify({ name: `${NESTED_JSX_PACKAGE}-build`, type: 'module' })
  )
  source.push(await realpath(path.join(nested, 'dist/index.jsx')))
  build.push(await realpath(path.join(nested, 'dist/index.js')))
  const solidOnly = path.join(root, 'node_modules', SOLID_ONLY_PACKAGE)
  await writeJsxPackage({
    folder: solidOnly,
    name: SOLID_ONLY_PACKAGE,
    exports: { solid: './dist/index.jsx' }
  })
  const kept = await realpath(path.join(solidOnly, 'dist/index.jsx'))
  source.push(kept)
  build.push(kept)
  const selfAliased = path.join(root, 'node_modules', SELF_ALIAS)
  await writeJsxPackage({
    folder: selfAliased,
    name: SELF_ALIAS,
    exports: JSX_BUILD
  })
  source.push(await realpath(path.join(root, SELF_ALIAS_TARGET)))
  build.push(await realpath(path.join(selfAliased, 'dist/index.js')))
  const conditioned = path.join(root, 'node_modules', CONDITION_PACKAGE)
  await writeJsxPackage({
    folder: conditioned,
    name: CONDITION_PACKAGE,
    exports: JSX_BUILD
  })
  await writeFile(
    path.join(conditioned, 'package.json'),
    JSON.stringify({
      name: CONDITION_PACKAGE,
      type: 'module',
      exports: {
        '.': JSX_BUILD,
        './data': { fixture: './dist/fixture.js', default: './dist/index.js' }
      }
    })
  )
  await writeFile(path.join(conditioned, 'dist/fixture.js'), 'export {}\n')
  const data = await realpath(path.join(conditioned, 'dist/fixture.js'))
  source.push(data)
  build.push(data)
  // A package with the name of the alias, which the alias hides.
  const hidden = path.join(root, 'node_modules', JSX_ALIAS)
  await mkdir(path.join(hidden, 'dist'), { recursive: true })
  await writeFile(
    path.join(hidden, 'package.json'),
    JSON.stringify({ name: JSX_ALIAS, type: 'module', main: './dist/index.js' })
  )
  await writeFile(path.join(hidden, 'dist/index.js'), 'export {}\n')
  const alias = await realpath(path.join(root, JSX_ALIAS_TARGET))
  return { source: [...source, alias], build: [...build, alias] }
}

async function readJsxResolution(root: string) {
  const { stdout } = await exec(execPath, [
    '--input-type=module',
    '--eval',
    jsxScript(root)
  ])
  return v.parse(jsxResolutionSchema, JSON.parse(stdout))
}

async function readSummary(run: SummaryRun) {
  const { HOST: _host, ...inherited } = env
  const { stdout } = await exec(
    execPath,
    ['--input-type=module', '--eval', summaryScript(run)],
    {
      env: {
        ...inherited,
        BASE_URL_TEST: 'http://127.0.0.1:4317',
        PORT: '4317'
      }
    }
  )
  return v.parse(summarySchema, JSON.parse(stdout))
}

it('declares the node, dom and browser projects', async context => {
  const summary = await readSummary({ root: await createRoot(context) })
  assert.deepEqual(summary.names, ['node', 'dom', 'browser'])
})

it('serves the build-only modules to the node project', async context => {
  const summary = await readSummary({ root: await createRoot(context) })
  assert.equal(summary.stubs[0], 'export default undefined')
  assert.match(summary.stubs[1] ?? '', /export const pageRoutes = \[\]/u)
  assert.equal(summary.stubs[2], "export const endpoint = '/_server'")
  // Prototype keys of a plain object would pass an `in` check.
  assert.deepEqual(summary.unknown, [null, null, null])
})

it('gives the dom and browser projects their own plugin instances', async context => {
  const summary = await readSummary({ root: await createRoot(context) })
  assert.equal(summary.sharesPlugins, false)
})

it('points the browser setup to a file the package ships', async context => {
  const summary = await readSummary({ root: await createRoot(context) })
  assert.equal(summary.setupFiles.length, 1)
  await Promise.all(summary.setupFiles.map(file => access(file)))
})

it('maps the Paraglide modules to the application folder', async context => {
  const root = await createRoot(context)
  const summary = await readSummary({ root })
  assert.equal(summary.paraglide, `${path.join(root, 'paraglide')}/`)
})

it('asks for no locale redirect in the tests of a static output', async context => {
  const root = await createRoot(context)
  const server = await readSummary({ root })
  assert.equal(server.redirects, true)
  const files = await readSummary({ root, options: { output: 'static' } })
  assert.equal(files.redirects, false)
})

it('adds no Paraglide setup or alias without the Paraglide settings', async context => {
  const summary = await readSummary({
    root: await createRoot(context, { hasI18n: false })
  })
  assert.deepEqual(summary.setupFiles, [])
  assert.equal(summary.paraglide, null)
})

it('passes only the test variables that are set', async context => {
  const summary = await readSummary({ root: await createRoot(context) })
  assert.deepEqual(summary.env, {
    BASE_URL_TEST: 'http://127.0.0.1:4317',
    PORT: '4317'
  })
})

it('starts the dom project at the root without the Paraglide settings', async context => {
  const summary = await readSummary({
    root: await createRoot(context, { hasI18n: false })
  })
  assert.equal(summary.domUrl, 'http://localhost/')
})

it('starts the dom project at the base locale of the Paraglide settings', async context => {
  const settings = JSON.stringify({
    baseLocale: 'fr',
    locales: ['fr', 'de', 'ja', 'ar']
  })
  const summary = await readSummary({
    root: await createRoot(context, { settings })
  })
  assert.equal(summary.domUrl, 'http://localhost/fr')
})

it('takes the URL of the dom project as an option, without reading the settings', async context => {
  const options = { domUrl: 'http://localhost/app' }
  const roots = await Promise.all([
    createRoot(context, { hasI18n: false }),
    createRoot(context),
    createRoot(context, { settings: '{ baseLocale' })
  ])
  const summaries = await Promise.all(
    roots.map(root => readSummary({ root, options }))
  )
  assert.deepEqual(
    summaries.map(summary => summary.domUrl),
    [options.domUrl, options.domUrl, options.domUrl]
  )
})

it('names the settings file when it cannot read the base locale', async context => {
  await assert.rejects(
    readSummary({
      root: await createRoot(context, { settings: '{ baseLocale' })
    }),
    /solidTest: cannot read the base locale from project\.inlang\/settings\.json/u
  )
  await assert.rejects(
    readSummary({ root: await createRoot(context, { settings: '{}' }) }),
    /solidTest: project\.inlang\/settings\.json must declare baseLocale as a string/u
  )
})

it('starts the test browser in en-US unless the application chooses a locale', async context => {
  const root = await createRoot(context)
  const summary = await readSummary({ root })
  const chosen = await readSummary({ root, options: { locale: 'pt-BR' } })
  assert.equal(summary.locale, 'en-US')
  assert.equal(chosen.locale, 'pt-BR')
})

it('resolves the source subpaths of an installed package to their real paths', async context => {
  const root = await createRoot(context)
  const source = await installSourcePackage({
    context,
    folder: root,
    name: RUNTIME
  })
  const resolved = await resolveIds({ root, ids: [`${RUNTIME}/headers`] })
  assert.deepEqual(resolved, [source])
})

it('leaves the other conditions and unknown subpaths to Vite', async context => {
  const root = await createRoot(context)
  await installSourcePackage({ context, folder: root, name: RUNTIME })
  const resolved = await resolveIds({
    root,
    ids: [`${RUNTIME}/constants`, `${RUNTIME}/missing`, RUNTIME, 'solid-js']
  })
  assert.deepEqual(resolved, [null, null, null, null])
})

it('leaves a solid condition that nests other conditions to Vite', async context => {
  const root = await createRoot(context)
  await installSourcePackage({ context, folder: root, name: RUNTIME })
  const resolved = await resolveIds({ root, ids: [`${RUNTIME}/nested`] })
  assert.deepEqual(resolved, [null])
})

it('takes the root entry of a package that gives the conditions without a subpath', async context => {
  const root = await createRoot(context)
  const folder = path.join(root, 'node_modules', RUNTIME)
  await mkdir(folder, { recursive: true })
  await writeFile(path.join(folder, 'index.ts'), 'export {}\n')
  await writeFile(
    path.join(folder, 'package.json'),
    JSON.stringify({ name: RUNTIME, exports: { solid: './index.ts' } })
  )
  const resolved = await resolveIds({ root, ids: [RUNTIME] })
  assert.deepEqual(resolved, [await realpath(path.join(folder, 'index.ts'))])
})

it('fails on the closest package with an unreadable manifest, above another copy', async context => {
  const workspace = await createRoot(context)
  const root = path.join(workspace, 'apps/web')
  await installSourcePackage({ context, folder: workspace, name: RUNTIME })
  const manifest = path.join(root, 'node_modules', RUNTIME, 'package.json')
  await mkdir(path.dirname(manifest), { recursive: true })
  await writeFile(manifest, '{')
  await assert.rejects(
    resolveIds({ root, ids: [`${RUNTIME}/headers`] }),
    /Cannot read .*apps\/web\/node_modules/u
  )
})

it('finds the package in a parent folder, as Node does', async context => {
  const workspace = await createRoot(context)
  const root = path.join(workspace, 'apps/web')
  await mkdir(root, { recursive: true })
  const source = await installSourcePackage({
    context,
    folder: workspace,
    name: RUNTIME
  })
  const resolved = await resolveIds({ root, ids: [`${RUNTIME}/headers`] })
  assert.deepEqual(resolved, [source])
})

it('resolves nothing when the source package is not installed', async context => {
  const root = await createRoot(context)
  const resolved = await resolveIds({ root, ids: [`${RUNTIME}/headers`] })
  assert.deepEqual(resolved, [null])
})

it('gives the node project the build of a package that publishes JSX under the solid condition', async context => {
  const root = await createRoot(context, { hasI18n: false })
  const { source, build } = await installJsxPackages(root)
  const resolved = await readJsxResolution(root)
  // Vite takes the condition from the tsconfig, which is why the plugin exists.
  assert.deepEqual(resolved.vite, source)
  assert.deepEqual(resolved.preset, build)
})

it('takes the list of source packages as an option', async context => {
  const root = await createRoot(context)
  const source = await installSourcePackage({
    context,
    folder: root,
    name: '@acme/ui'
  })
  await installSourcePackage({ context, folder: root, name: RUNTIME })
  const resolved = await resolveIds({
    root,
    ids: ['@acme/ui/headers', `${RUNTIME}/headers`],
    sourcePackages: ['@acme/ui']
  })
  assert.deepEqual(resolved, [source, null])
})
