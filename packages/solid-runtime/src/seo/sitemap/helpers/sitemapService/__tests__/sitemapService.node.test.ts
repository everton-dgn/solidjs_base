import {
  HTTP_NOT_FOUND,
  HTTP_OK,
  HTTP_SERVICE_UNAVAILABLE
} from '#solid-runtime/http/constants.ts'
import { locales } from '#solid-runtime/i18n/locale/index.ts'
import { createPublicationController } from '#solid-runtime/infra/server/publication/index.ts'
import type { PublicationOptions } from '#solid-runtime/infra/server/publication/types.ts'

import {
  SITEMAP_BYTE_LIMIT,
  SITEMAP_SOURCES_TIMEOUT_MS,
  SITEMAP_URL_LIMIT
} from '../../../constants.ts'
import type { SitemapPartitionSource } from '../../../source-types.ts'
import { buildSitemap } from '../../buildSitemap/index.ts'
import { matchSitemapRoute } from '../../matchSitemapRoute/index.ts'
import {
  buildSitemapIndexResponse,
  buildSitemapPartResponse
} from '../index.ts'

const publication = {
  runPublication: (options: PublicationOptions) =>
    createPublicationController({
      total: 1,
      sitemap: 1,
      markdown: 1,
      sources: 4,
      perSource: 4,
      outputs: 1,
      reservedBytes: 52_428_800
    }).runPublication(options)
}

type SitemapPartitionReadOptions = Parameters<
  SitemapPartitionSource['readPartition']
>[0]

const siteUrl = 'https://example.com'
const { signal } = new AbortController()
const LONG_PATH_CHARS = 1000
const matchRoute = matchSitemapRoute([
  { path: '/blog/:slug', page: true },
  { path: '/blog/static', page: true },
  { path: '/stories/*rest', page: true }
])
const manifest = {
  entries: [{ path: '/blog/static' }],
  sources: [],
  dynamicRoutes: [
    { path: '/blog/:slug', isIndexable: true },
    { path: '/stories/*rest', isIndexable: true }
  ]
}

function source(entries: string[]): SitemapPartitionSource {
  return {
    id: 'blog',
    routePath: '/blog/:slug',
    listPartitions: () => Promise.resolve(['first']),
    readPartition: () => Promise.resolve(entries.map(path => ({ path })))
  }
}

describe('partitioned sitemap', () => {
  it('answers 404 for an empty page catalog', async () => {
    const response = await buildSitemapIndexResponse({
      publication,
      manifest: { ...manifest, entries: [] },
      sources: [],
      siteUrl,
      signal,
      matchRoute
    })
    expect(response.status).toBe(HTTP_NOT_FOUND)
    expect(response.headers.get('cache-control')).toBe('no-store')
    await expect(response.text()).resolves.toBe('')
  })

  it('splits static pages by bytes and keeps a small urlset', async () => {
    const small = await buildSitemapIndexResponse({
      publication,
      manifest,
      sources: [],
      siteUrl,
      signal,
      matchRoute
    })
    await expect(small.text()).resolves.toContain('<urlset')
    const large = await buildSitemapIndexResponse({
      publication,
      manifest: {
        ...manifest,
        entries: [
          { path: `/${'a'.repeat(LONG_PATH_CHARS)}` },
          { path: `/${'b'.repeat(LONG_PATH_CHARS)}` }
        ]
      },
      sources: [],
      siteUrl,
      signal,
      matchRoute,
      byteBudget: 20_000
    })
    await expect(large.text()).resolves.toContain('<sitemapindex')
  })

  it('accepts the exact byte budget and rejects a group one unit above it', async () => {
    const entries = [{ path: '/blog/static' }]
    const exact = new TextEncoder().encode(
      buildSitemap({ entries, siteUrl })
    ).byteLength
    const accepted = await buildSitemapIndexResponse({
      publication,
      manifest,
      sources: [],
      siteUrl,
      signal,
      matchRoute,
      byteBudget: exact
    })
    expect(accepted.status).toBe(HTTP_OK)
    const rejected = await buildSitemapIndexResponse({
      publication,
      manifest,
      sources: [],
      siteUrl,
      signal,
      matchRoute,
      byteBudget: exact - 1
    })
    expect(rejected.status).toBe(HTTP_SERVICE_UNAVAILABLE)
  })

  it('splits two groups only when their sum exceeds the byte budget', async () => {
    const entries = [
      { path: `/${'a'.repeat(LONG_PATH_CHARS)}` },
      { path: `/${'b'.repeat(LONG_PATH_CHARS)}` }
    ]
    const encoder = new TextEncoder()
    const combined = buildSitemap({ entries, siteUrl })
    const exact = encoder.encode(combined).byteLength
    const options = {
      publication,
      manifest: { ...manifest, entries },
      sources: [],
      siteUrl,
      signal,
      matchRoute,
      byteBudget: exact
    }
    const atLimit = await buildSitemapIndexResponse(options)
    expect({
      status: atLimit.status,
      body: await atLimit.text()
    }).toStrictEqual({
      status: HTTP_OK,
      body: combined
    })

    const splitOptions = { ...options, byteBudget: exact - 1 }
    const aboveLimit = await buildSitemapIndexResponse(splitOptions)
    const index = await aboveLimit.text()
    expect({
      status: aboveLimit.status,
      parts: [...index.matchAll(/<loc>(?<url>[^<]+)<\/loc>/gu)].map(
        match => match.groups?.url
      )
    }).toStrictEqual({
      status: HTTP_OK,
      parts: [
        `${siteUrl}/sitemaps/pages/1.xml`,
        `${siteUrl}/sitemaps/pages/2.xml`
      ]
    })

    for (const [position, entry] of entries.entries()) {
      const response = await buildSitemapPartResponse({
        ...splitOptions,
        kind: 'pages',
        part: String(position + 1)
      })
      expect(response.status).toBe(HTTP_OK)
      const body = await response.text()
      expect(body).toBe(buildSitemap({ entries: [entry], siteUrl }))
      expect(encoder.encode(body).byteLength).toBeLessThanOrEqual(exact - 1)
    }
    const missing = await buildSitemapPartResponse({
      ...splitOptions,
      kind: 'pages',
      part: '3'
    })
    expect(missing.status).toBe(HTTP_NOT_FOUND)
  })
})

describe('URL limits and source selection', () => {
  it(
    'keeps the exact count in one urlset and splits one entry above it',
    { timeout: 30_000 },
    async () => {
      const count = Math.floor(SITEMAP_URL_LIMIT / locales.length)
      const entries = Array.from({ length: count }, (_, index) => ({
        path: `/page-${index}`
      }))
      const atLimit = await buildSitemapIndexResponse({
        publication,
        manifest: { ...manifest, entries },
        sources: [],
        siteUrl,
        signal,
        matchRoute,
        byteBudget: SITEMAP_BYTE_LIMIT
      })
      expect(atLimit.status).toBe(HTTP_OK)
      await expect(atLimit.text()).resolves.toContain('<urlset')
      const above = await buildSitemapIndexResponse({
        publication,
        manifest: { ...manifest, entries: [...entries, { path: '/extra' }] },
        sources: [],
        siteUrl,
        signal,
        matchRoute,
        byteBudget: SITEMAP_BYTE_LIMIT
      })
      expect(above.status).toBe(HTTP_OK)
      await expect(above.text()).resolves.toContain('<sitemapindex')
    }
  )

  it('queries only the requested partition', async () => {
    const selected = {
      ...source(['/blog/first']),
      listPartitions: vi.fn<() => Promise<string[]>>(() =>
        Promise.reject(new Error('Must not enumerate partitions'))
      )
    }
    const other = {
      ...source(['/stories/second']),
      id: 'stories',
      routePath: '/stories/*rest',
      listPartitions: vi.fn<() => Promise<string[]>>(() =>
        Promise.reject(new Error('Must not query another source'))
      ),
      readPartition: vi.fn<SitemapPartitionSource['readPartition']>(() =>
        Promise.resolve([{ path: '/stories/second' }])
      )
    }
    const response = await buildSitemapPartResponse({
      publication,
      manifest,
      sources: [selected, other],
      siteUrl,
      signal,
      matchRoute,
      kind: 'source',
      source: 'blog',
      part: 'first'
    })
    expect(response.status).toBe(HTTP_OK)
    await expect(response.text()).resolves.toContain('/blog/first')
    expect(other.readPartition).not.toHaveBeenCalled()
    expect(selected.listPartitions).not.toHaveBeenCalled()
    expect(other.listPartitions).not.toHaveBeenCalled()
  })

  it('does not read the static inventory when it serves a dynamic part', async () => {
    const isolated = {
      ...manifest,
      get entries(): typeof manifest.entries {
        throw new Error('The static inventory must not be read')
      }
    }
    const response = await buildSitemapPartResponse({
      publication,
      manifest: isolated,
      sources: [source(['/blog/first'])],
      siteUrl,
      signal,
      matchRoute,
      kind: 'source',
      source: 'blog',
      part: 'first'
    })
    expect(response.status).toBe(HTTP_OK)
  })
})

describe('source validation and eventual consistency', () => {
  it('rejects a static page that shadows the dynamic route', async () => {
    const response = await buildSitemapPartResponse({
      publication,
      manifest,
      sources: [source(['/blog/static'])],
      siteUrl,
      signal,
      matchRoute,
      kind: 'source',
      source: 'blog',
      part: 'first'
    })
    expect(response.status).toBe(HTTP_SERVICE_UNAVAILABLE)
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('accepts an effective splat and rejects a source under an inherited noindex', async () => {
    const stories = {
      ...source(['/stories/a/b']),
      id: 'stories',
      routePath: '/stories/*rest'
    }
    const accepted = await buildSitemapPartResponse({
      publication,
      manifest,
      sources: [stories],
      siteUrl,
      signal,
      matchRoute,
      kind: 'source',
      source: 'stories',
      part: 'first'
    })
    expect(accepted.status).toBe(HTTP_OK)
    const rejected = await buildSitemapIndexResponse({
      publication,
      manifest: {
        ...manifest,
        dynamicRoutes: [{ path: '/stories/*rest', isIndexable: false }]
      },
      sources: [stories],
      siteUrl,
      signal,
      matchRoute
    })
    expect(rejected.status).toBe(HTTP_SERVICE_UNAVAILABLE)
  })

  it('answers 404 without cache for a removed or empty partition', async () => {
    const removed = await buildSitemapPartResponse({
      publication,
      manifest,
      sources: [source([])],
      siteUrl,
      signal,
      matchRoute,
      kind: 'source',
      source: 'blog',
      part: 'removed'
    })
    expect(removed.status).toBe(HTTP_NOT_FOUND)
    expect(removed.headers.get('cache-control')).toBe('no-store')
  })

  it('an old index can point to a part removed by an update', async () => {
    let isPresent = true
    const changing = {
      ...source([]),
      readPartition: () =>
        Promise.resolve(isPresent ? [{ path: '/blog/first' }] : [])
    }
    const index = await buildSitemapIndexResponse({
      publication,
      manifest,
      sources: [changing],
      siteUrl,
      signal,
      matchRoute
    })
    await expect(index.text()).resolves.toContain('/sitemaps/blog/first.xml')
    isPresent = false
    const removed = await buildSitemapPartResponse({
      publication,
      manifest,
      sources: [changing],
      siteUrl,
      signal,
      matchRoute,
      kind: 'source',
      source: 'blog',
      part: 'first'
    })
    expect(removed.status).toBe(HTTP_NOT_FOUND)
    expect(removed.headers.get('cache-control')).toBe('no-store')
  })

  it('publishes an insertion, a move between parts and an eventual rollback', async () => {
    let activePart = 'a'
    const changing = {
      ...source([]),
      listPartitions: () => Promise.resolve([activePart]),
      readPartition: ({ id }: SitemapPartitionReadOptions) =>
        Promise.resolve(id === activePart ? [{ path: '/blog/post' }] : [])
    }
    const options = {
      publication,
      manifest,
      sources: [changing],
      siteUrl,
      signal,
      matchRoute
    }
    const initial = await buildSitemapIndexResponse(options)
    await expect(initial.text()).resolves.toContain('/sitemaps/blog/a.xml')
    activePart = 'b'
    const updated = await buildSitemapIndexResponse(options)
    await expect(updated.text()).resolves.toContain('/sitemaps/blog/b.xml')
    const oldPart = await buildSitemapPartResponse({
      ...options,
      kind: 'source',
      source: 'blog',
      part: 'a'
    })
    expect(oldPart.status).toBe(HTTP_NOT_FOUND)
    const newPart = await buildSitemapPartResponse({
      ...options,
      kind: 'source',
      source: 'blog',
      part: 'b'
    })
    expect(newPart.status).toBe(HTTP_OK)
    activePart = 'a'
    const rollback = await buildSitemapPartResponse({
      ...options,
      kind: 'source',
      source: 'blog',
      part: 'a'
    })
    expect(rollback.status).toBe(HTTP_OK)
  })

  it('cancels the wait when the source ignores the signal', async () => {
    vi.useFakeTimers()
    try {
      const blocked = {
        ...source([]),
        readPartition: () =>
          Promise.withResolvers<readonly { path: string }[]>().promise
      }
      const pending = buildSitemapPartResponse({
        publication,
        manifest,
        sources: [blocked],
        siteUrl,
        signal,
        matchRoute,
        kind: 'source',
        source: 'blog',
        part: 'first'
      })
      await vi.advanceTimersByTimeAsync(SITEMAP_SOURCES_TIMEOUT_MS)
      const response = await pending
      expect(response.status).toBe(HTTP_SERVICE_UNAVAILABLE)
    } finally {
      vi.useRealTimers()
    }
  })
})
