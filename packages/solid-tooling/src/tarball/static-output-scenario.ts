import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createReadStream } from 'node:fs'
import {
  access,
  appendFile,
  glob,
  mkdir,
  readFile,
  rm,
  writeFile
} from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { env } from 'node:process'

import { chromium } from 'playwright'
import * as v from 'valibot'

import { run } from './scenario-process.ts'

const HashesSchema = v.array(v.string())
const HashManifestSchema = v.object({
  pages: v.record(v.string(), HashesSchema),
  union: HashesSchema
})
const HTTP_OK = 200
const HTTP_NOT_FOUND = 404

// The scripts that a policy must allow by hash: those in the page itself, without
// the data blocks, which a browser does not run.
function inlineScriptHashes(html: string): Set<string> {
  const scripts = html.matchAll(
    /<script(?<attributes>[^>]*)>(?<code>[\s\S]*?)<\/script>/gu
  )
  return new Set(
    [...scripts].flatMap(({ groups }) => {
      const attributes = groups?.attributes ?? ''
      if (/\s(?:src=|type="application\/)/u.test(attributes)) return []
      const digest = createHash('sha256').update(groups?.code ?? '')
      return [`sha256-${digest.digest('base64')}`]
    })
  )
}

type StaticScenario = {
  app: string
  deadline: number
  isTranslated: boolean
}

type RefusalInput = Pick<StaticScenario, 'app' | 'deadline'> & {
  sitemap: string
}
async function checkRefusals({
  app,
  deadline,
  sitemap
}: RefusalInput): Promise<void> {
  const file = (name: string) => path.join(app, name)

  const errorPage = file('src/routes/server-error')
  await mkdir(errorPage)
  await writeFile(
    path.join(errorPage, 'index.tsx'),
    'export default () => null'
  )
  await run({
    cwd: app,
    deadline,
    args: ['build'],
    expectedError: /render failed during SSR/u
  })
  await rm(errorPage, { recursive: true })
  const entry = file('src/entry-server.tsx')
  const streamingEntry = await readFile(entry, 'utf8')
  await writeFile(
    entry,
    streamingEntry.replaceAll('renderToStream', 'renderToString')
  )
  await run({
    cwd: app,
    deadline,
    args: ['build'],
    expectedError: /render incomplete: use renderToStream/u
  })
  await writeFile(entry, streamingEntry)
  const article = file('src/routes/articles/[id]')
  await mkdir(article, { recursive: true })
  await writeFile(
    path.join(article, 'index.tsx'),
    'export default function Article() { return <main>Article</main> }'
  )
  await run({
    cwd: app,
    deadline,
    args: ['build'],
    expectedError: /output: static cannot enumerate pages/u
  })
  // The sitemap registry requires its declared route to exist before reporting source kinds.
  const staticSitemap = await readFile(sitemap, 'utf8')
  await writeFile(sitemap, staticSitemap.replace('sources: [],', 'sources,'))
  await run({
    cwd: app,
    deadline,
    args: ['build'],
    expectedError:
      /output: static cannot publish array or partitioned sitemap sources/u
  })
  await writeFile(sitemap, staticSitemap)
  await rm(article, { recursive: true })
  const client = file('src/entry-client.tsx')
  const source = await readFile(client, 'utf8')
  await writeFile(
    file('src/operation.ts'),
    "export async function operation() { 'use server'; return 'ok' }"
  )
  await writeFile(
    client,
    `import { operation } from './operation.ts'; void operation();\n${source}`
  )
  await run({
    cwd: app,
    deadline,
    args: ['build'],
    expectedError: /output: static cannot publish server functions/u
  })
}

async function checkLocaleHydration(origin: string): Promise<void> {
  const browser = await chromium.launch({
    channel: env.CI ? 'chrome' : undefined
  })
  try {
    const page = await browser.newPage({ locale: 'de-DE' })
    await page.addInitScript(`document.addEventListener('securitypolicyviolation', event => {
          document.documentElement.dataset.blockedDirective = event.effectiveDirective
        })`)
    await page.goto(origin)
    await page.waitForSelector('html[data-client-locale]', {
      timeout: 10_000
    })
    assert.equal(
      await page.locator('html').getAttribute('data-client-locale'),
      'fr'
    )
    assert.equal(await page.locator('html').getAttribute('lang'), 'fr-FR')
    assert.equal(
      await page.locator('html').getAttribute('data-blocked-directive'),
      null
    )
    assert.equal(
      await page.locator('p').first().textContent(),
      'Bonjour le monde'
    )
    const missing = await page.goto(`${origin}/de/inexistente`)
    assert.equal(missing?.status(), HTTP_NOT_FOUND)
    await page.waitForSelector('html[data-client-locale="de"]')
    assert.equal(await page.locator('html').getAttribute('lang'), 'de-DE')
    assert.equal(await page.locator('p').first().textContent(), 'Hallo Welt')
  } finally {
    await browser.close()
  }
}

export async function checkStaticOutput({
  app,
  deadline,
  isTranslated
}: StaticScenario): Promise<void> {
  const file = (name: string) => path.join(app, name)
  const component = file('src/App.tsx')
  const appSource = await readFile(component, 'utf8')
  const aboutTitle = 'About the scenario'
  const localizedTitle = `{event && new URL(event.request.url).pathname.endsWith('/about') ? '${aboutTitle}' : 'Scenario application'}`
  const aboutRoute = `{ path: '/about', info: { seo: { title: '${aboutTitle}' } }, component: () => <main>Scenario application</main> },`
  const staticApp = isTranslated
    ? appSource
        .replace(
          'getRequestEvent, isServer',
          'getRequestEvent, httpStatus, HydrationScript, isServer'
        )
        .replace(
          '  const theme =',
          "  if (event && new URL(event.request.url).pathname.endsWith('/404.html')) httpStatus(404)\n  const theme ="
        )
        .replace(
          '</head>',
          '<HydrationScript /><script type="module" src="/src/entry-client.tsx" async /></head>'
        )
        .replace(
          '<title>Scenario application</title>',
          `<title>${localizedTitle}</title>`
        )
    : appSource.replace('routes: [', `routes: [${aboutRoute}`)
  await writeFile(component, staticApp)
  const config = file('vite.config.ts')
  const configSource = await readFile(config, 'utf8')
  await writeFile(
    config,
    configSource
      .replace(/serverSetup: '[^']+',/u, "output: 'static',")
      .replace('securityHeaders: SECURITY_HEADERS,', '')
      .replace('sitemap: true', 'sitemap: { static: true }')
      .replace('seo: {', isTranslated ? 'seo: { robots: {},' : 'seo: {')
  )
  for (const name of ['articles', 'catalog']) {
    await rm(file(`src/routes/${name}`), { recursive: true })
  }
  await mkdir(file('src/routes/robots.txt'), { recursive: true })
  await writeFile(
    file('src/routes/robots.txt/index.ts'),
    "export { GET } from '@evertondgn/solid-runtime/seo/robots-route'"
  )
  const sitemap = file('src/infra/server/sitemap/index.ts')
  const sitemapSource = await readFile(sitemap, 'utf8')
  await writeFile(
    sitemap,
    sitemapSource
      .replace(
        'index, pages, array, source',
        'index, pages, array, source, inventory'
      )
      .replace('  sources,', '  sources: [],')
  )
  await mkdir(file('src/routes/sitemaps/static.json'), { recursive: true })
  await writeFile(
    file('src/routes/sitemaps/static.json/index.ts'),
    "export { inventory as GET } from '../../../infra/server/sitemap/index.ts'"
  )
  if (isTranslated) {
    const catchAll = file('src/routes/[...rest]')
    await mkdir(catchAll)
    await writeFile(
      path.join(catchAll, 'index.tsx'),
      'export default () => null'
    )
    await appendFile(
      file('src/entry-client.tsx'),
      "\nimport { getLocale } from '../paraglide/runtime.js'; document.documentElement.dataset.clientLocale = getLocale()"
    )
  }
  const converter = file('src/routes/converter/index.tsx')
  const converterSource = await readFile(converter, 'utf8')
  if (!isTranslated) {
    await run({
      cwd: app,
      deadline,
      args: ['build'],
      expectedError: /cannot publish dynamic Markdown/u
    })
  }
  await writeFile(
    converter,
    converterSource.replace("markdown: 'dynamic'", 'markdown: false')
  )
  await run({ cwd: app, deadline, args: ['build'] })
  for (const absent of [
    '.output/server',
    '.vercel/output',
    '.output/public/_markdown/static.json',
    '.output/public/sitemaps/static.json'
  ]) {
    await assert.rejects(access(file(absent)), { code: 'ENOENT' })
  }
  const hashFile = await readFile(file('.output/csp-hashes.json'), 'utf8')
  const { pages: pageHashes, union } = v.parse(
    HashManifestSchema,
    JSON.parse(hashFile)
  )
  const publicFolder = file('.output/public')
  for await (const name of glob('**/*.html', { cwd: publicFolder })) {
    const html = await readFile(path.join(publicFolder, name), 'utf8')
    const hashes = new Set(pageHashes[`/${name}`])
    assert.deepEqual(hashes, inlineScriptHashes(html), name)
  }
  const scriptSources = union.map(hash => `'${hash}'`).join(' ')
  const server = createServer((request, response) => {
    response.setHeader(
      'content-security-policy',
      `default-src 'self'; script-src 'self' ${scriptSources}`
    )
    const url = new URL(request.url ?? '/', 'http://localhost')
    if (url.pathname === '/de/inexistente') {
      response.statusCode = HTTP_NOT_FOUND
      url.pathname = '/de/404.html'
    }
    const name = path.extname(url.pathname)
      ? url.pathname
      : path.join(url.pathname, 'index.html')
    if (name.endsWith('.js')) {
      response.setHeader('content-type', 'text/javascript')
    }
    if (name.endsWith('.html')) response.setHeader('content-type', 'text/html')
    const stream = createReadStream(path.join(app, '.output/public', name))
    stream.on('error', () => response.writeHead(HTTP_NOT_FOUND).end())
    stream.pipe(response)
  })
  server.listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    const address = server.address()
    assert.ok(address !== null && typeof address === 'object')
    const origin = `http://127.0.0.1:${address.port}`
    const pages = isTranslated ? ['', '/fr', '/de', '/it', '/ja'] : ['']
    for (const prefix of pages) {
      for (const page of ['/', '/about']) {
        const response = await fetch(origin + prefix + page)
        assert.equal(response.status, HTTP_OK, prefix + page)
        const html = await response.text()
        const homeTitle = isTranslated
          ? 'Scenario application'
          : 'Scenario page'
        const title = page === '/about' ? aboutTitle : homeTitle
        assert.match(html, new RegExp(`<title[^>]*>${title}</title>`, 'u'))
        const published = path.posix.join(prefix + page, 'index.html')
        assert.deepEqual(
          new Set(pageHashes[published]),
          inlineScriptHashes(html),
          published
        )
        assert.doesNotMatch(html, /\snonce=/u)
        if (isTranslated) {
          assert.ok(
            html.includes(`lang="${prefix.slice(1) || 'fr'}`),
            prefix + page
          )
        }
      }
    }
    if (isTranslated) {
      await checkLocaleHydration(origin)
    }
    const markdownPaths = (isTranslated ? pages.slice(1) : pages).map(
      prefix => [`${prefix}/about.md`, 'Scenario application'] as const
    )
    for (const [name, content] of [
      ...markdownPaths,
      ['/sitemap.xml', '<?xml'],
      ['/robots.txt', 'User-agent:'],
      ['/llms.txt', '#'],
      ['/llms-full.txt', '#']
    ] as const) {
      const response = await fetch(origin + name)
      assert.equal(response.status, HTTP_OK, name)
      const body = await response.text()
      assert.ok(body.includes(content), name)
    }
  } finally {
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
  }
  if (!isTranslated) await checkRefusals({ app, deadline, sitemap })
}
