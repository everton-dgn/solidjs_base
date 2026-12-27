/* oxlint-disable node/no-sync -- Read completed artifacts in the owned temporary application. */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import * as v from 'valibot'

type Build = { app: string; ids: string[]; clientIds: string[] }
type Converter = { url: string; llms: boolean }
type Smoke = { app: string; scenario: string; origin: string }
const FeaturesSchema = v.object({
  markdown: v.boolean(),
  static: v.boolean(),
  llms: v.boolean(),
  full: v.boolean()
})
const REQUEST_TIMEOUT = 5000
const HTTP_OK = 200
const HTTP_NOT_FOUND = 404
// The value of LLMS_DESCRIBEDBY_LINK in the runtime, which the tooling does not
// depend on.
const LLMS_DESCRIBEDBY_LINK = '</llms.txt>; rel="describedby"'
const LINK_PARAM =
  /;\s*(?<name>[^\s;=]+)\s*(?:=\s*(?:"(?<quoted>[^"]*)"|(?<bare>[^\s;]*)))?/gu

// The relations of a Link value, from its first rel parameter. The parameters
// are read in order, so a "; rel=" inside a quoted value does not count.
function relationsOf(value: string): string[] {
  const parameters = value.replace(/^\s*<[^>]*>/u, '')
  const rel = [...parameters.matchAll(LINK_PARAM)].find(
    ({ groups }) => groups?.name?.toLowerCase() === 'rel'
  )?.groups
  return (rel?.quoted ?? rel?.bare ?? '').toLowerCase().split(/\s+/u)
}

// The values of the Link header with the describedby relation, in any
// spelling, among the other values that the render may write there.
function describedBy(link: string | null): string[] {
  return (link ?? '')
    .split(/,\s*(?=<)/u)
    .filter(value => relationsOf(value).includes('describedby'))
}

function assertNoPublication(response: Response): void {
  assert.doesNotMatch(
    response.headers.get('content-type') ?? '',
    /text\/(?:plain|markdown)/u
  )
  // The render of the 404 page may write other values in Link.
  assert.deepEqual(describedBy(response.headers.get('link')), [])
}

function readFeatures(app: string): v.InferOutput<typeof FeaturesSchema> {
  const file = path.join(app, 'scenario-publication.json')
  return v.parse(FeaturesSchema, JSON.parse(readFileSync(file, 'utf8')))
}

async function smokeConverter({ url, llms }: Converter): Promise<void> {
  // The page is dynamic in every profile, so a request answers it.
  for (const method of ['GET', 'HEAD']) {
    const converted = await fetch(url, {
      method,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT)
    })
    assert.equal(converted.status, HTTP_OK)
    assert.equal(
      converted.headers.get('content-type'),
      'text/markdown; charset=utf-8'
    )
    assert.deepEqual(
      describedBy(converted.headers.get('link')),
      llms ? [LLMS_DESCRIBEDBY_LINK] : []
    )
    const convertedBody = await converted.text()
    assert.equal(convertedBody.trim(), method === 'GET' ? 'a b' : '')
  }
}

export function assertPublicationBuild({ app, ids, clientIds }: Build): void {
  const features = readFeatures(app)
  assert.equal(
    ids.some(id => /\/seo\/markdown\//u.test(id)),
    features.markdown,
    'Markdown service modules must follow seo.markdown'
  )
  assert.equal(
    ids.some(id => /\/seo\/llms\//u.test(id)),
    features.llms,
    'Disabled llms bundled an llms module'
  )
  if (!features.markdown) {
    assert.ok(
      !ids.some(id => /mdream/u.test(id)),
      'Disabled Markdown bundled the converter'
    )
  }
  assert.ok(
    !clientIds.some(id => /mdream|\/seo\/(?:markdown|llms)\//u.test(id)),
    'Publication services entered the client build'
  )
  const output = path.join(app, '.vercel/output')
  if (!existsSync(output)) return
  const config = readFileSync(path.join(output, 'config.json'), 'utf8')
  const files = readdirSync(path.join(output, 'static'), {
    recursive: true,
    encoding: 'utf8'
  })
  assert.equal(
    files.some(file => file.endsWith('.md')),
    features.static,
    'Static Markdown files must follow seo.markdown.static'
  )
  assert.equal(
    files.includes('llms.txt'),
    features.llms,
    'llms.txt artifact must follow seo.llms'
  )
  assert.equal(
    files.includes('llms-full.txt'),
    features.full,
    'llms-full.txt artifact must follow seo.llmsFull'
  )
  if (!features.static) {
    assert.doesNotMatch(
      config,
      /\\\.md|_markdown/u,
      'Disabled static Markdown left publication rules'
    )
  }
  if (!features.llms) {
    assert.doesNotMatch(
      config,
      /llms|describedby/u,
      'Disabled llms left a route or describedby Link'
    )
  }
}

export async function smokePublication({
  app,
  scenario,
  origin
}: Smoke): Promise<void> {
  if (scenario === 'client-only') return
  const features = readFeatures(app)
  const prefix = scenario === 'ssr-i18n' ? '/fr' : ''
  // The ssr-i18n fixture has no router and renders its page for every path.
  const missingStatus = scenario === 'ssr-plain' ? HTTP_NOT_FOUND : HTTP_OK
  if (features.markdown) {
    await smokeConverter({
      url: `${origin}${prefix}/converter.md`,
      llms: features.llms
    })
  }
  for (const method of ['GET', 'HEAD']) {
    for (const page of ['/index.md', '/about.md']) {
      const response = await fetch(`${origin}${prefix}${page}`, {
        method,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT)
      })
      assert.equal(response.status, features.markdown ? HTTP_OK : missingStatus)
      const text = await response.text()
      if (features.markdown) {
        assert.equal(
          response.headers.get('content-type'),
          'text/markdown; charset=utf-8'
        )
        assert.equal(text.includes('Scenario application'), method === 'GET')
        assert.equal(text.includes('<html'), false)
      } else {
        assert.match(response.headers.get('content-type') ?? '', /text\/html/u)
      }
      const announcesIndex =
        features.llms && features.markdown && !features.static
      assert.deepEqual(
        describedBy(response.headers.get('link')),
        announcesIndex ? [LLMS_DESCRIBEDBY_LINK] : []
      )
    }
    const response = await fetch(`${origin}/llms.txt`, {
      method,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT)
    })
    const text = await response.text()
    if (features.llms) {
      assert.equal(response.status, HTTP_OK)
      if (method === 'HEAD') assert.equal(text, '')
      else {
        assert.match(text, /^# Scenario application\n/u)
        assert.ok(
          text.includes(
            `https://scenario.example${prefix}/about${features.markdown ? '.md' : ''}`
          )
        )
        assert.equal(text.includes('/llms-full.txt'), features.full)
      }
    } else {
      assert.equal(response.status, missingStatus)
      assertNoPublication(response)
      assert.doesNotMatch(text, /^# /u)
    }
    const full = await fetch(`${origin}/llms-full.txt`, {
      method,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT)
    })
    const body = await full.text()
    if (features.full) {
      assert.equal(full.status, HTTP_OK)
      if (method === 'HEAD') assert.equal(body, '')
      else assert.ok(body.includes('Scenario application'))
    } else {
      assert.equal(full.status, missingStatus)
      assertNoPublication(full)
    }
  }
}
