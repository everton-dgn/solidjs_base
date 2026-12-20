import assert from 'node:assert/strict'
import { mkdir, readFile, realpath, symlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import solid from '@solidjs/vite-plugin'
import * as v from 'valibot'
import { build, type Plugin } from 'vite-plus'

type Application = { app: string; packageFolder: string }
type ModuleGraph = Map<string, string[]>
type EntryModules = { file: string; graph: ModuleGraph }
type BuiltEntries = { output: string; modules: Map<string, string[]> }

const RUNTIME_ROOT = path.resolve(import.meta.dirname, '../..')
const PACKAGE_NAME = '@evertondgn/solid-runtime'
const VIRTUAL_PREFIX = 'virtual:'
const FEATURES_ENTRY = 'features'
// What an application of plain Vite and the Solid plugin writes to use the
// entries that need no module of the preset.
const FEATURES_SOURCE = `import { serverEnv } from '${PACKAGE_NAME}/env'
import { createSecurityHeaders } from '${PACKAGE_NAME}/middleware/security-headers'
import { convertHtml } from '${PACKAGE_NAME}/seo/convert-html'
import { createRobots } from '${PACKAGE_NAME}/seo/create-robots'
import { defineTheme } from '${PACKAGE_NAME}/theme/define-theme'
import { provideRequestEvent } from '@solidjs/web/storage'

const url = 'https://scenario.example/'
const request = new Request(url)
const page = () => new Response('<main><h1>Title</h1><p>Text</p></main>', { headers: { 'content-type': 'text/html' } })
const { securityHeaders } = createSecurityHeaders()
const secured = await provideRequestEvent({ request }, () => securityHeaders(request, async () => page()))
const theme = defineTheme({ cookieName: 'app-theme', colors: { light: '#fff', dark: '#000' } })
export const results = {
  csp: secured.headers.get('content-security-policy'),
  frame: secured.headers.get('x-frame-options'),
  markdown: await convertHtml({ response: page(), url, signal: AbortSignal.timeout(5000) }),
  robots: await createRobots({ groups: [{ userAgents: ['*'], allow: ['/'] }] })().text(),
  themeScript: theme.themeScript('system'),
  env: Object.keys(serverEnv)
}
`
const PRESET_PREFIX = 'virtual:solid-app/'
// The names of the third column of docs/entry-points.md.
const PLUGIN_MODULES: Record<string, string> = {
  routes: 'virtual:file-routes',
  'server functions': 'virtual:solid-server-function-handler'
}
const ENTRY_ROW =
  /^\| \[`(?<entry>[^`]+)`\]\([^)]*\)\s*\| (?<preset>[^|]+?)\s*\| (?<plugin>[^|]+?)\s*\|$/gmu

const stringMap = v.record(v.string(), v.string())
const versionsSchema = v.optional(stringMap, {})
const targetSchema = v.union([
  v.object({ solid: v.string() }),
  v.object({ default: v.string() })
])
const exportSchema = v.union([v.string(), targetSchema])
const manifestSchema = v.object({
  exports: v.record(v.string(), exportSchema),
  dependencies: versionsSchema,
  peerDependencies: versionsSchema
})
const resultsSchema = v.object({
  csp: v.string(),
  frame: v.string(),
  markdown: v.string(),
  robots: v.string(),
  themeScript: v.string(),
  env: v.array(v.string())
})
const featuresSchema = v.object({ results: resultsSchema })
type Manifest = v.InferOutput<typeof manifestSchema>

async function readManifest(folder: string): Promise<Manifest> {
  const file = path.join(folder, 'package.json')
  return v.parse(manifestSchema, JSON.parse(await readFile(file, 'utf8')))
}

// Only what an application without the preset installs: the dependencies and
// the peers of the runtime, from the copies of this workspace.
async function linkDependencies({
  app,
  packageFolder
}: Application): Promise<void> {
  const { dependencies, peerDependencies } = await readManifest(packageFolder)
  const names = Object.keys({ ...dependencies, ...peerDependencies })
  for (const name of ['solid-js', ...names]) {
    const link = path.join(app, 'node_modules', name)
    await mkdir(path.dirname(link), { recursive: true })
    await symlink(
      await realpath(path.join(RUNTIME_ROOT, 'node_modules', name)),
      link
    )
  }
}

function recordGraph(graph: ModuleGraph): Plugin {
  return {
    name: 'record-graph',
    enforce: 'pre',
    resolveId: id =>
      id.startsWith(VIRTUAL_PREFIX) ? { id, external: true } : undefined,
    buildEnd() {
      for (const id of this.getModuleIds()) {
        const module = this.getModuleInfo(id)
        graph.set(id, [
          ...(module?.importedIds ?? []),
          ...(module?.dynamicallyImportedIds ?? [])
        ])
      }
    }
  }
}

function virtualModules({ file, graph }: EntryModules): string[] {
  assert.ok(graph.has(file), `${file} is not in the build`)
  const modules = new Set([file])
  for (const id of modules) {
    for (const imported of graph.get(id) ?? []) modules.add(imported)
  }
  return [...modules].filter(id => id.startsWith(VIRTUAL_PREFIX)).toSorted()
}

function outputName(entry: string): string {
  return entry.replace('./', '').replaceAll('/', '__')
}

function columnModules(value: string): string[] {
  return value === 'None' ? [] : value.split(', ')
}

async function documentedModules(
  packageFolder: string
): Promise<Map<string, string[]>> {
  const guide = await readFile(
    path.join(RUNTIME_ROOT, 'docs/entry-points.md'),
    'utf8'
  )
  const rows = [...guide.matchAll(ENTRY_ROW)].map(({ groups }) => {
    const preset = columnModules(groups?.preset ?? '').map(
      name => `${PRESET_PREFIX}${name.replaceAll('`', '')}`
    )
    const plugin = columnModules(groups?.plugin ?? '').map(
      name => PLUGIN_MODULES[name] ?? name
    )
    return [groups?.entry ?? '', [...preset, ...plugin].toSorted()] as const
  })
  const { exports } = await readManifest(packageFolder)
  assert.deepEqual(
    rows.map(([entry]) => entry).toSorted(),
    Object.keys(exports)
      .filter(entry => entry !== './package.json')
      .toSorted(),
    'docs/entry-points.md must list every entry once'
  )
  return new Map(rows)
}

// One Vite build with the Solid plugin and nothing of the tooling. The virtual
// modules stay external, so the entries that need the preset also build and
// show in the graph what they import.
export async function buildWithoutPreset({
  app,
  packageFolder
}: Application): Promise<BuiltEntries> {
  await linkDependencies({ app, packageFolder })
  const { exports } = await readManifest(packageFolder)
  const files = new Map<string, string>()
  for (const [entry, target] of Object.entries(exports)) {
    if (typeof target === 'string') continue
    const file = 'solid' in target ? target.solid : target.default
    files.set(entry, path.join(packageFolder, file))
  }
  const source = path.join(app, 'features.ts')
  await writeFile(source, FEATURES_SOURCE)
  const graph: ModuleGraph = new Map()
  const output = path.join(app, 'out')
  await build({
    root: app,
    configFile: false,
    logLevel: 'error',
    plugins: [recordGraph(graph), solid({ ssr: true })],
    ssr: { noExternal: true },
    build: {
      ssr: true,
      outDir: output,
      rolldownOptions: {
        input: {
          [FEATURES_ENTRY]: source,
          ...Object.fromEntries(
            [...files.keys()].map(entry => [
              outputName(entry),
              entry.replace('.', PACKAGE_NAME)
            ])
          )
        }
      }
    }
  })
  return {
    output,
    modules: new Map(
      [...files].map(([entry, file]) => [
        entry,
        virtualModules({ file, graph })
      ])
    )
  }
}

export async function assertDocumentedModules({
  packageFolder,
  modules
}: Pick<Application, 'packageFolder'> &
  Pick<BuiltEntries, 'modules'>): Promise<void> {
  const documented = await documentedModules(packageFolder)
  for (const [entry, expected] of documented) {
    assert.deepEqual(modules.get(entry), expected, entry)
  }
}

// The entries without virtual modules, loaded by plain Node from the build.
export async function assertEntriesLoad({
  output,
  modules
}: BuiltEntries): Promise<void> {
  const entries = [...modules].filter(([, imported]) => imported.length === 0)
  assert.ok(entries.length > 0, 'every entry imports a virtual module')
  for (const [entry] of entries) {
    const file = path.join(output, `${outputName(entry)}.mjs`)
    await assert.doesNotReject(import(pathToFileURL(file).href), entry)
  }
}

export async function assertFeaturesRun(output: string): Promise<void> {
  const loaded: unknown = await import(
    pathToFileURL(path.join(output, `${FEATURES_ENTRY}.mjs`)).href
  )
  const { results } = v.parse(featuresSchema, loaded)
  assert.match(results.csp, /script-src 'nonce-[^']+' 'strict-dynamic'/u)
  assert.equal(results.frame, 'DENY')
  assert.equal(results.markdown.trim(), '# Title\n\nText')
  assert.match(results.robots, /^User-agent: \*\nAllow: \/$/mu)
  assert.match(results.themeScript, /const theme = "system"/u)
  assert.deepEqual(results.env.toSorted(), ['BASE_URL_TEST', 'HOST', 'PORT'])
}
