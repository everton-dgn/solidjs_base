import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  mkdir,
  mkdtemp,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'

import * as v from 'valibot'
import { createServer } from 'vite-plus'

import { generateMessages } from '../../generateMessages/index.ts'
import {
  LOCALES,
  writeMessages,
  writeProject,
  writeSettings
} from '../../testProject/index.ts'
import { i18nPlugin } from '../index.ts'
import {
  contains,
  MESSAGES,
  POLL_MS,
  PROJECT_WRITES,
  readRuntime,
  startServer,
  waitFor
} from '../testDevServer/index.ts'

// The hooks that the test calls, none of which reads the plugin context.
const WatchPluginSchema = v.object({
  configResolved: v.function(),
  watchChange: v.object({ handler: v.function() })
})

type PartsOptions = { file: string; content: string }

const SETTLE_MS = 1500
const HTTP_ERROR = 500
// Keep both writes inside the catalog debounce window.
const WRITE_PAUSE_MS = 20

async function exists(file: string): Promise<boolean> {
  try {
    await stat(file)
    return true
  } catch {
    return false
  }
}

// Save in two parts to reproduce an editor performing multiple writes.
async function writeInParts({ file, content }: PartsOptions): Promise<void> {
  const middle = content.indexOf(',')
  const handle = await open(file, 'w')
  try {
    await handle.write(content.slice(0, middle))
    await delay(WRITE_PAUSE_MS)
    await handle.write(content.slice(middle))
  } finally {
    await handle.close()
  }
}

describe('i18n catalog preparation', () => {
  it('prepares the catalogs before the official plugin reads the same change', () => {
    const [preparation] = i18nPlugin()

    // WHY: the dev server runs watchChange in parallel unless a hook sets
    // sequential, and a test that saves files cannot see the order when the
    // watcher joins the writes.
    assert.partialDeepStrictEqual(preparation, {
      name: 'project:i18n-catalogs',
      watchChange: { sequential: true }
    })
  })

  it('makes the next plugin wait until the catalogs are prepared', async context => {
    const root = await mkdtemp(path.join(tmpdir(), 'i18n-watch-'))
    context.after(() => rm(root, { recursive: true, force: true }))
    await writeProject({ root, messages: MESSAGES })
    const [preparation] = i18nPlugin()
    const plugin = v.parse(WatchPluginSchema, preparation)
    await plugin.configResolved({ root })
    const aggregate = path.join(root, '.paraglide/messages/it.json')
    const before = await readFile(aggregate, 'utf8')
    const file = path.join(root, 'src/routes/Home/i18n/it.json')
    await writeMessages({
      root,
      messages: { ...MESSAGES, home_title: 'Changed' }
    })

    await plugin.watchChange.handler(file)

    assert.notEqual(await readFile(aggregate, 'utf8'), before)
  })
})

describe('i18n dev updates', () => {
  it('blocks requests while a catalog is invalid and recovers after the fix', async context => {
    const server = await startServer({ context })
    assert.notEqual(await server.status(), HTTP_ERROR)

    await writeFile(
      path.join(server.root, 'src/routes/Home/i18n/it.json'),
      JSON.stringify({ home_title: 'Title' })
    )
    await waitFor(async () => (await server.status()) === HTTP_ERROR)
    assert.ok(server.payloads().includes('error'))
    assert.match(
      await server.body(),
      /it\.json: missing-translation.*home_body/u
    )

    await writeMessages({ root: server.root, messages: MESSAGES })
    await waitFor(async () => (await server.status()) !== HTTP_ERROR)
    // Identical aggregates do not trigger HMR; preparation reloads to clear
    // the error overlay it published.
    assert.ok(server.payloads().includes('full-reload'))
  })

  it('compiles a catalog change without cascades from generated files', async context => {
    const server = await startServer({ context })
    const [, catalog] = PROJECT_WRITES
    assert.ok(catalog)
    const target = path.join(server.root, catalog.file)
    const aggregate = path.join(server.root, '.paraglide/messages/it.json')
    const output = path.join(server.root, catalog.output)

    await writeFile(target, catalog.update(await readFile(target, 'utf8')))
    await waitFor(() =>
      contains({ root: server.root, ...catalog, file: catalog.output })
    )
    const before = await Promise.all([stat(aggregate), stat(output)])
    // Generated files and repeated events must not start another round.
    await delay(SETTLE_MS)
    const after = await Promise.all([stat(aggregate), stat(output)])
    assert.deepEqual(
      after.map(info => info.mtimeMs),
      before.map(info => info.mtimeMs)
    )
    assert.deepEqual(server.payloads(), [])
  })

  it('regenerates the runtime when the base locale changes', async context => {
    const server = await startServer({ context })
    assert.match(await readRuntime(server.root), /baseLocale = "de";/u)

    await writeSettings({
      root: server.root,
      baseLocale: 'fr',
      locales: LOCALES
    })
    await waitFor(async () =>
      /baseLocale = "fr";/u.test(await readRuntime(server.root))
    )
    assert.ok(!server.payloads().includes('error'))
    assert.notEqual(await server.status(), HTTP_ERROR)
  })

  it('compiles the complete compiler configuration without transient errors after a save in multiple writes', async context => {
    const server = await startServer({ context })
    const file = path.join(server.root, 'project.inlang/paraglide.config.ts')
    const source = await readFile(file, 'utf8')
    const statuses: number[] = []
    const requestController = new AbortController()
    const requestWhileSaving = async () => {
      while (!requestController.signal.aborted) {
        statuses.push(await server.status())
        await delay(POLL_MS)
      }
    }
    const pendingRequests = requestWhileSaving()

    try {
      await writeInParts({
        file,
        content: source.replace(
          "cookieName: 'locale'",
          "cookieName: 'test-locale'"
        )
      })
      await waitFor(async () =>
        /cookieName = "test-locale"/u.test(await readRuntime(server.root))
      )
      await waitFor(async () => (await server.status()) !== HTTP_ERROR)
    } finally {
      requestController.abort()
      await pendingRequests
    }
    assert.ok(!statuses.includes(HTTP_ERROR))
  })

  it('blocks requests while the compiler configuration is invalid and recovers', async context => {
    const server = await startServer({ context })
    const file = path.join(server.root, 'project.inlang/paraglide.config.ts')
    const source = await readFile(file, 'utf8')
    const runtime = await readRuntime(server.root)

    await writeFile(
      file,
      source.replace("trailingSlash: 'never'", "trailingSlash: 'invalid'")
    )
    await waitFor(async () => (await server.status()) === HTTP_ERROR)
    assert.equal(await readRuntime(server.root), runtime)

    await writeFile(
      file,
      source.replace("cookieName: 'locale'", "cookieName: 'test-locale'")
    )
    await waitFor(async () =>
      /cookieName = "test-locale"/u.test(await readRuntime(server.root))
    )
    await waitFor(async () => (await server.status()) !== HTTP_ERROR)
  })

  it('blocks requests while the locale settings are invalid and recovers after the fix', async context => {
    const server = await startServer({ context })

    await writeSettings({
      root: server.root,
      baseLocale: 'de',
      locales: [...LOCALES, 'ja']
    })
    await waitFor(async () => (await server.status()) === HTTP_ERROR)
    assert.match(await server.body(), /missing locales \[ja\]/u)

    await writeSettings({
      root: server.root,
      baseLocale: 'de',
      locales: LOCALES
    })
    await waitFor(async () => (await server.status()) !== HTTP_ERROR)
    await waitFor(async () =>
      /locales = \/\*\* @type \{const\} \*\/ \(\["de",\s*"fr",\s*"it"\]\)/u.test(
        await readRuntime(server.root)
      )
    )
  })

  it('discovers consumers added and removed while the server runs', async context => {
    const server = await startServer({ context })
    const consumer = path.join(server.root, 'src/routes/About')
    const staging = path.join(consumer, 'staging')
    const output = path.join(server.root, 'paraglide/messages/about_title.js')
    await mkdir(staging, { recursive: true })
    for (const locale of LOCALES) {
      await writeFile(
        path.join(staging, `${locale}.json`),
        JSON.stringify({ about_title: 'About' })
      )
    }

    // All locales appear and disappear together, as in a branch switch.
    await rename(staging, path.join(consumer, 'i18n'))
    await waitFor(() => exists(output))
    await rename(path.join(consumer, 'i18n'), staging)
    await waitFor(async () => !(await exists(output)))
    assert.ok(!server.payloads().includes('error'))
  })

  it('keeps complete message modules when the standalone generator runs', async context => {
    const server = await startServer({ context })
    const directory = path.join(server.root, 'paraglide')
    const files = await readdir(directory, { recursive: true })
    const message = path.join(directory, 'messages/home_title.js')
    const before = await readFile(message, 'utf8')

    await generateMessages(server.root)

    assert.deepEqual(await readdir(directory, { recursive: true }), files)
    assert.equal(await readFile(message, 'utf8'), before)
    assert.match(await readRuntime(server.root), /baseLocale = "de"/u)
  })

  it('keeps the watcher disabled when the config disables it', async context => {
    const root = await mkdtemp(path.join(tmpdir(), 'i18n-plugin-'))
    context.after(() => rm(root, { recursive: true, force: true }))
    await writeProject({ root, messages: MESSAGES })
    const server = await createServer({
      root,
      configFile: false,
      logLevel: 'silent',
      appType: 'custom',
      server: { middlewareMode: true, watch: null },
      optimizeDeps: { noDiscovery: true, include: [] },
      plugins: [i18nPlugin()]
    })
    try {
      assert.equal(server.config.server.watch, null)
      assert.match(await readRuntime(root), /baseLocale = "de"/u)
    } finally {
      await server.close()
    }
  })

  for (const { file, update, output, expected } of PROJECT_WRITES) {
    it(`publishes only the completed ${file} when it is written in parts`, async context => {
      const server = await startServer({ context })
      const target = path.join(server.root, file)

      await writeInParts({
        file: target,
        content: update(await readFile(target, 'utf8'))
      })
      await waitFor(() =>
        contains({ root: server.root, file: output, expected })
      )
      assert.ok(!server.payloads().includes('error'))
      assert.notEqual(await server.status(), HTTP_ERROR)
    })
  }
})

describe('i18n dev directory discovery', () => {
  it('discovers catalogs renamed into a new consumer before it is watched', async context => {
    const server = await startServer({ context })
    const outside = await mkdtemp(path.join(tmpdir(), 'i18n-consumer-'))
    context.after(() => rm(outside, { recursive: true, force: true }))
    const tree = path.join(outside, 'About')
    const consumer = path.join(server.root, 'src/routes/About')
    const output = path.join(server.root, 'paraglide/messages/about_title.js')
    await mkdir(path.join(tree, 'staging'), { recursive: true })
    for (const locale of LOCALES) {
      await writeFile(
        path.join(tree, 'staging', `${locale}.json`),
        JSON.stringify({ about_title: 'About' })
      )
    }
    const watch = fs.watch.bind(fs)
    const watchFile = fs.watchFile.bind(fs)
    let renames = 0
    // Chokidar scans the directory before watching it; a rename between
    // those steps emits no file event. The harness polls on macOS, where
    // Chokidar watches with fs.watchFile.
    const renameBeforeWatch = (target: unknown) => {
      if (
        renames > 0 ||
        !String(target).endsWith(path.join('src', 'routes', 'About'))
      ) {
        return
      }
      // oxlint-disable-next-line node/no-sync -- The rename must happen before the watch exists.
      fs.renameSync(path.join(consumer, 'staging'), path.join(consumer, 'i18n'))
      renames += 1
    }
    context.mock.method(fs, 'watch', (...args: Parameters<typeof fs.watch>) => {
      renameBeforeWatch(args[0])
      return watch(...args)
    })
    context.mock.method(
      fs,
      'watchFile',
      (...args: Parameters<typeof fs.watchFile>) => {
        renameBeforeWatch(args[0])
        return watchFile(...args)
      }
    )

    await rename(tree, consumer)
    await waitFor(() => Promise.resolve(renames === 1))
    assert.equal(renames, 1)
    await waitFor(() => exists(output))
    await rename(path.join(consumer, 'i18n'), path.join(consumer, 'staging'))
    await waitFor(async () => !(await exists(output)))
    assert.ok(!server.payloads().includes('error'))
  })
})
