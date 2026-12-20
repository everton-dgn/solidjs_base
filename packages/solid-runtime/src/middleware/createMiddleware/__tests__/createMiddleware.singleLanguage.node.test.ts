import { createRequestEvent } from '@solidjs/web'
import { provideRequestEvent } from '@solidjs/web/storage'
import { endpoint } from 'virtual:solid-server-function-handler'

import { localizedRedirect } from '#solid-runtime/i18n/localizedRedirect/index.ts'

import { createSecurityHeaders } from '../../securityHeaders/index.ts'
import type { Middleware, StartMiddleware } from '../../types.ts'
import { createMiddleware } from '../index.ts'

type Visit = { href: string; path: string; referer?: string }

const ORIGIN = 'http://localhost'

// The modules that the preset serves to an application without translations.
vi.mock(import('virtual:solid-app/request-middleware'), () => ({
  createRequestLocale:
    () =>
    ({ next }) =>
      next()
}))
vi.mock(import('virtual:solid-app/locale'), () => ({
  locales: ['en'],
  baseLocale: 'en',
  getLocale: () => 'en',
  setLocale: vi.fn<() => undefined>(),
  extractLocaleFromUrl: vi.fn<() => undefined>(),
  localizeHref: (href: string) => href,
  deLocalizeUrl: (url: string | { readonly href: string }) =>
    new URL(typeof url === 'string' ? url : url.href)
}))

async function redirectFrom({ href, path, referer }: Visit) {
  const event = createRequestEvent(
    new Request(`${ORIGIN}${path}`, { headers: referer ? { referer } : {} })
  )
  const extra: Middleware = () => Promise.resolve(localizedRedirect({ href }))
  const middleware = createMiddleware({
    security: createSecurityHeaders(),
    extra: [extra]
  })
  const response = await provideRequestEvent(event, () =>
    middleware(event, vi.fn<() => Promise<Response>>())
  )
  return response.headers.get('location')
}

// Writes the address that a relative redirect takes during the render.
function renderTarget(): Promise<Response> {
  const { headers } = localizedRedirect({ href: '?saved=1' })
  return Promise.resolve(
    new Response(headers.get('location'), {
      headers: { 'content-type': 'text/html' }
    })
  )
}

describe('runtime middleware chain of a single language', () => {
  it.each([
    ['?saved=1', '/docs/chapter?saved=1'],
    ['../next', '/next'],
    ['#part', '/docs/chapter#part']
  ])(
    'resolves the relative redirect %s from the page',
    async (href, target) => {
      await expect(redirectFrom({ href, path: '/docs/chapter' })).resolves.toBe(
        target
      )
    }
  )

  it('keeps the base of the page in the error page of a failed document', async () => {
    vi.stubEnv('DEV', false)
    vi.spyOn(console, 'error').mockImplementation(vi.fn())
    const event = createRequestEvent(new Request(`${ORIGIN}/docs/chapter`))
    const middleware = createMiddleware({
      security: createSecurityHeaders(),
      document: vi
        .fn<StartMiddleware>()
        .mockRejectedValue(new Error('PRIVATE_DOCUMENT'))
    })
    const response = await provideRequestEvent(event, () =>
      middleware(event, renderTarget)
    )

    await expect(response.text()).resolves.toBe('/docs/chapter?saved=1')
  })

  it('resolves the redirect of a server function from the calling page', async () => {
    await expect(
      redirectFrom({
        href: '?saved=1',
        path: `${endpoint}/save`,
        referer: `${ORIGIN}/docs/chapter`
      })
    ).resolves.toBe('/docs/chapter?saved=1')
  })
})
