import { getLocale } from '@paraglide/runtime.js'
import { createRequestEvent } from '@solidjs/web'
import { provideRequestEvent } from '@solidjs/web/storage'

import { createSecurityHeaders } from '../../securityHeaders/index.ts'
import { createLocalizeRequest } from '../index.ts'

// The preset serves this export to a static output, which has no server that
// could redirect.
vi.mock(import('virtual:solid-app/locale-request'), async importOriginal => ({
  ...(await importOriginal()),
  shouldRedirect: vi.fn<() => undefined>()
}))

describe('localized request of a static output', () => {
  it('renders a page without asking for a redirect', async () => {
    const localizeRequest = createLocalizeRequest(createSecurityHeaders())
    const request = new Request('https://example.com/fr/docs')
    const response = await provideRequestEvent(
      createRequestEvent(request),
      () =>
        localizeRequest({
          request,
          next: () => Promise.resolve(new Response(getLocale()))
        })
    )

    await expect(response.text()).resolves.toBe('fr')
  })

  it('renders an address without a prefix in the base language', async () => {
    const localizeRequest = createLocalizeRequest(createSecurityHeaders())
    const request = new Request('https://example.com/docs', {
      headers: { 'accept-language': 'fr' }
    })
    const response = await provideRequestEvent(
      createRequestEvent(request),
      () =>
        localizeRequest({
          request,
          next: () => Promise.resolve(new Response(getLocale()))
        })
    )

    expect(response.ok).toBe(true)
    expect(response.headers.get('location')).toBeNull()
  })
})
