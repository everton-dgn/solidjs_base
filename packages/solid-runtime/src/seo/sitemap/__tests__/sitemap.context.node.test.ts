import type { APIEvent } from 'filesystem-routing/api'

import {
  HTTP_NOT_FOUND,
  HTTP_OK,
  HTTP_SERVICE_UNAVAILABLE
} from '#solid-runtime/http/constants.ts'
import {
  PUBLICATION_PHASE_ENV,
  PUBLICATION_PRERENDER_PHASE
} from '#solid-runtime/infra/server/publication/protocol.js'

import type { SitemapEntry } from '../source-types.ts'

type Handler = (event: APIEvent) => Promise<Response>

describe('shared context of the sitemap handlers', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it.each([
    { isProduction: true, expectedCollections: 1 },
    { isProduction: false, expectedCollections: 4 }
  ])(
    'is shared in production and refreshed in development: $isProduction',
    async ({ isProduction, expectedCollections }) => {
      vi.resetModules()
      vi.stubEnv('PROD', isProduction)
      vi.stubEnv(PUBLICATION_PHASE_ENV, PUBLICATION_PRERENDER_PHASE)
      const collector =
        await import('../helpers/collectSitemapEntries/index.ts')
      const collect = vi
        .spyOn(collector, 'collectSitemapEntries')
        .mockReturnValue({
          entries: [{ path: '/' }],
          sources: []
        })
      const { index: root } = await import('@testing/sitemap/routes.ts')
      const { pages } = await import('@testing/sitemap/routes.ts')
      const { source } = await import('@testing/sitemap/routes.ts')
      const { array: arrayRoute } = await import('@testing/sitemap/routes.ts')
      const calls: [Handler, string, number][] = [
        [root, '/sitemap.xml', HTTP_OK],
        [pages, '/sitemaps/pages/1.xml', HTTP_OK],
        [source, '/sitemaps/absent/a.xml', HTTP_NOT_FOUND],
        [arrayRoute, '/sitemaps/array.xml', HTTP_NOT_FOUND]
      ]
      for (const [handler, path, status] of calls) {
        const response = await handler({
          request: new Request(`https://example.com${path}`)
        })
        expect(response.status).toBe(status)
      }
      expect(collect).toHaveBeenCalledTimes(expectedCollections)
    }
  )

  it('does not walk routes or accept the inventory outside the prerender', async () => {
    vi.resetModules()
    vi.stubEnv('PROD', true)
    vi.stubEnv(PUBLICATION_PHASE_ENV, '')
    vi.stubGlobal('__nitro_main__', 'file:///absent/index.mjs')
    vi.spyOn(console, 'error').mockReturnValue()
    const collector = await import('../helpers/collectSitemapEntries/index.ts')
    const collect = vi.spyOn(collector, 'collectSitemapEntries')
    const { pages } = await import('@testing/sitemap/routes.ts')
    const { source } = await import('@testing/sitemap/routes.ts')
    const { inventory } = await import('@testing/sitemap/routes.ts')
    const invalid = await pages({
      request: new Request('https://example.com/sitemaps/pages/x.xml')
    })
    expect(invalid.status).toBe(HTTP_NOT_FOUND)
    const missing = await pages({
      request: new Request('https://example.com/sitemaps/pages/1.xml')
    })
    expect({
      status: missing.status,
      cacheControl: missing.headers.get('cache-control')
    }).toStrictEqual({
      status: HTTP_SERVICE_UNAVAILABLE,
      cacheControl: 'no-store'
    })
    const absent = await source({
      request: new Request('https://example.com/sitemaps/absent/a.xml')
    })
    expect(absent.status).toBe(HTTP_NOT_FOUND)
    const listing = await inventory()
    expect({
      status: listing.status,
      cacheControl: listing.headers.get('cache-control')
    }).toStrictEqual({ status: HTTP_NOT_FOUND, cacheControl: 'no-store' })
    expect(collect).not.toHaveBeenCalled()
  })

  it('answers the inventory only in the prerender, without calling sources', async () => {
    vi.resetModules()
    vi.stubEnv('PROD', true)
    vi.stubEnv(PUBLICATION_PHASE_ENV, PUBLICATION_PRERENDER_PHASE)
    vi.stubEnv('PUBLICATION_BUILD_ID', 'build-under-test')
    const readArraySource = vi.fn<() => SitemapEntry[]>(() => [])
    const collector = await import('../helpers/collectSitemapEntries/index.ts')
    vi.spyOn(collector, 'collectSitemapEntries').mockReturnValue({
      entries: [{ path: '/' }],
      sources: [readArraySource],
      sourceRoutes: ['/blog/:slug']
    })
    const { inventory } = await import('@testing/sitemap/routes.ts')
    const response = await inventory()
    expect(response.status).toBe(HTTP_OK)
    await expect(response.json()).resolves.toMatchObject({
      buildId: 'build-under-test',
      pagePartCount: 1,
      hasArraySources: true,
      hasPartitionSources: false,
      identities: { entries: [{ path: '/' }] }
    })
    expect(readArraySource).not.toHaveBeenCalled()
  })
})
