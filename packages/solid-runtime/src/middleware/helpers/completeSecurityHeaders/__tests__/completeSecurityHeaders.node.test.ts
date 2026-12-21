import { completeSecurityHeaders } from '../index.ts'

describe('security headers of a response from another step', () => {
  it('returns writable headers when a fetched response misses none', async () => {
    const upstream = await fetch('data:text/html,<h1>Blog</h1>')
    const response = completeSecurityHeaders({
      response: upstream,
      applySecurityHeaders: secured => secured
    })
    response.headers.set('content-language', 'fr')

    expect(response.headers.get('content-language')).toBe('fr')
    expect(response.headers.get('content-type')).toBe('text/html')
    await expect(response.text()).resolves.toBe('<h1>Blog</h1>')
  })

  it('keeps the same response when its headers are writable', () => {
    const response = new Response('page')

    expect(
      completeSecurityHeaders({
        response,
        applySecurityHeaders: secured => secured
      })
    ).toBe(response)
  })
})
