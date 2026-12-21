import { LLMS_DESCRIBEDBY_LINK } from '@evertondgn/solid-runtime/server/publication-protocol'
import { expect, test } from '@playwright/test'

import { testLanguages } from '@/tests/helpers/testLanguages/index.ts'

const HTTP_OK = 200
const HTTP_REDIRECT = 307
const HTTP_NOT_FOUND = 404
const HTTP_NOT_ACCEPTABLE = 406
const MINIMUM_PAGE_LENGTH = 500
const MINIMUM_ERROR_LENGTH = 20
const LOCALES = testLanguages.locales.map(locale => ({
  ...testLanguages.labels(locale),
  missing: testLanguages.labels(locale).missingHeading
}))
const PAGE_PATHS = ['', '/about', '/contact', '/privacy']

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

// The Markdown keeps the Link values of the render, such as the preloads that
// Solid writes, and announces the index once. Any spelling of the relation
// counts, so a second one cannot hide.
function describedBy(link: string | undefined): string[] {
  return (link ?? '')
    .split(/,\s*(?=<)/u)
    .filter(value => relationsOf(value).includes('describedby'))
}

for (const { locale, tag, missing } of LOCALES) {
  for (const path of PAGE_PATHS) {
    test(`negotiates HTML and Markdown at ${testLanguages.path(locale, path)}`, async ({
      request
    }) => {
      const pathname = testLanguages.path(locale, path)
      const negotiated = await request.get(pathname, {
        maxRedirects: 0,
        headers: { accept: 'text/markdown' }
      })
      const markdownPath = testLanguages.path(
        locale,
        path ? `${path}.md` : '/index.md'
      )
      expect(negotiated.status()).toBe(HTTP_OK)
      expect(negotiated.headers()['content-type']).toContain('text/markdown')
      expect(negotiated.headers().vary?.toLowerCase().split(/,\s*/u)).toContain(
        'accept'
      )
      expect(describedBy(negotiated.headers().link)).toStrictEqual([
        LLMS_DESCRIBEDBY_LINK
      ])
      expect(await negotiated.text()).toContain('# ')
      const markdown = await request.get(markdownPath, {
        maxRedirects: 0,
        headers: {
          accept: 'text/markdown',
          cookie: `session=private; locale=${locale === testLanguages.third ? testLanguages.base : testLanguages.third}`
        }
      })
      // The file comes from the build: the static layer writes neither locale nor cookie.
      expect(markdown.status()).toBe(HTTP_OK)
      expect(markdown.headers()['set-cookie']).toBeUndefined()
      expect(markdown.headers()['cache-control']).not.toBe('private, no-store')
      const body = await markdown.text()
      expect(body.trim().length).toBeGreaterThanOrEqual(MINIMUM_PAGE_LENGTH)
      expect(body).toMatch(/^# .+$/mu)
      if (path) expect(body).toContain('\n## ')
      expect(body).not.toMatch(/<!doctype|<script/iu)

      const html = await request.get(pathname, {
        maxRedirects: 0,
        headers: { accept: 'text/html' }
      })
      expect(html.status()).toBe(HTTP_OK)
      expect(html.headers()['content-type']).toContain('text/html')
      expect(html.headers().vary?.toLowerCase().split(/,\s*/u)).toContain(
        'accept'
      )
      expect(html.headers()['content-language']).toBe(
        testLanguages.header(locale)
      )
      expect(html.headers()['content-security-policy']).toContain(
        "script-src 'nonce-"
      )
      const htmlBody = await html.text()
      expect(htmlBody).toMatch(/<!doctype html>/iu)
      expect(htmlBody).toContain('type="text/markdown"')
      expect(htmlBody).toContain(markdownPath)

      const head = await request.head(pathname, {
        headers: { accept: 'text/markdown', cookie: `locale=${locale}` }
      })
      expect(head.status()).toBe(HTTP_OK)
      expect(head.headers()['content-type']).toBe(
        'text/markdown; charset=utf-8'
      )
      expect(head.headers()['set-cookie']).toBeUndefined()
      expect(head.headers()['content-language']).toBe(
        testLanguages.header(locale)
      )
      expect(describedBy(head.headers().link)).toStrictEqual([
        LLMS_DESCRIBEDBY_LINK
      ])
      expect(await head.body()).toHaveLength(0)
    })
  }

  test(`serves a noindex Markdown 404 and preserves HTML in ${locale}`, async ({
    request
  }) => {
    const path = testLanguages.path(locale, '/__agent-readiness-missing-page')
    const response = await request.get(path, {
      headers: { accept: 'text/markdown' }
    })
    expect(response.status()).toBe(HTTP_NOT_FOUND)
    expect(response.headers()['content-type']).toContain('text/markdown')
    expect(response.headers()['content-language']).toBe(
      testLanguages.header(locale)
    )
    expect(response.headers().vary?.toLowerCase().split(/,\s*/u)).toContain(
      'accept'
    )
    expect(response.headers()['content-security-policy']).toContain(
      "script-src 'none'"
    )
    expect(response.headers()['x-robots-tag']).toBe('noindex')
    expect(response.headers()['cache-control']).toBe('private, no-store')
    // The function does not announce the index on errors; on Vercel, the
    // extension rule of the `.md` files is another layer, documented separately.
    expect(describedBy(response.headers().link)).toStrictEqual([])
    const body = await response.text()
    expect(body).toContain(`# ${missing}`)
    expect(body).toContain('404')
    expect(body.length).toBeGreaterThan(MINIMUM_ERROR_LENGTH)
    expect(body).not.toMatch(/<!doctype|<script/iu)

    const head = await request.head(path, {
      headers: { accept: 'text/markdown' }
    })
    expect(head.status()).toBe(HTTP_NOT_FOUND)
    expect(head.headers()['content-type']).toContain('text/markdown')
    expect(await head.body()).toHaveLength(0)

    const html = await request.get(path, { headers: { accept: 'text/html' } })
    expect(html.status()).toBe(HTTP_NOT_FOUND)
    expect(html.headers()['content-type']).toContain('text/html')
    expect(await html.text()).toMatch(/<!doctype html>/iu)
  })

  test(`localizes the excluded 404 regardless of Accept in ${locale}`, async ({
    request
  }) => {
    const path = testLanguages.path(locale, '/__agent-readiness-excluded-page')
    const response = await request.get(path, {
      headers: { accept: 'application/json', cookie: '' }
    })
    expect(response.status()).toBe(HTTP_NOT_FOUND)
    expect(response.headers()['content-type']).toContain('text/html')
    expect(response.headers()['content-language']).toBe(
      testLanguages.header(locale)
    )
    if (testLanguages.hasPrefix) {
      expect(response.headers()['cache-control']).toBe('private, no-store')
      expect(response.headers().vary?.toLowerCase().split(/,\s*/u)).toContain(
        'cookie'
      )
    } else {
      expect(response.headers()['cache-control']).toBeUndefined()
      expect(response.headers().vary?.toLowerCase() ?? '').not.toContain(
        'cookie'
      )
    }
    const html = await response.text()
    const htmlTag = /<html\b[^>]*>/u.exec(html)?.[0]
    expect(htmlTag).toContain(`lang="${tag}"`)
    const head = await request.head(path, {
      headers: { accept: 'application/json', cookie: '' }
    })
    expect(head.status()).toBe(HTTP_NOT_FOUND)
    expect(head.headers()['content-language']).toBe(
      testLanguages.header(locale)
    )
    expect(await head.body()).toHaveLength(0)
  })
}

test('preserves language negotiation and Markdown across the root redirect', async ({
  request
}) => {
  const headers = {
    accept: 'text/markdown',
    'accept-language': testLanguages.tag(testLanguages.alternate),
    cookie: ''
  }
  if (testLanguages.hasPrefix) {
    const redirect = await request.get('/', { headers, maxRedirects: 0 })
    expect(redirect.status()).toBe(HTTP_REDIRECT)
    expect(new URL(redirect.headers().location ?? '').pathname).toBe(
      testLanguages.path(testLanguages.alternate, '')
    )
    expect(redirect.headers().vary).toBe('Cookie, Accept-Language')
    expect(redirect.headers()['cache-control']).toBe('private, no-store')
  } else {
    const direct = await request.get('/', { headers, maxRedirects: 0 })
    expect(direct.status()).toBe(HTTP_OK)
    expect(direct.headers().location).toBeUndefined()
  }
  const markdown = await request.get('/', { headers })
  expect(markdown.status()).toBe(HTTP_OK)
  expect(markdown.headers()['content-type']).toContain('text/markdown')
  expect(markdown.headers().vary?.toLowerCase().split(/,\s*/u)).toContain(
    'accept'
  )
  expect(markdown.headers()['content-language']).toBe(
    testLanguages.header(testLanguages.alternate)
  )
  expect(await markdown.text()).toMatch(/^# .+$/mu)
  const html = await request.get('/', { headers: { accept: 'text/html' } })
  expect(html.status()).toBe(HTTP_OK)
  expect(html.headers()['content-type']).toContain('text/html')
  expect(html.headers().vary?.toLowerCase().split(/,\s*/u)).toContain('accept')
})

test('serves a Markdown 404 after an unprefixed missing-page redirect', async ({
  request
}) => {
  const response = await request.get('/__ora-404-probe-agent-readiness', {
    headers: { accept: 'text/markdown' }
  })
  expect(response.status()).toBe(HTTP_NOT_FOUND)
  expect(response.headers()['content-type']).toContain('text/markdown')
  expect(response.headers().vary?.toLowerCase().split(/,\s*/u)).toContain(
    'accept'
  )
  expect(await response.text()).toMatch(/^# .+$/mu)
})

for (const page of [
  { path: '/', status: HTTP_NOT_ACCEPTABLE, contentType: 'text/plain' },
  {
    path: '/__agent-readiness-unprefixed-excluded',
    status: HTTP_NOT_FOUND,
    contentType: 'text/html'
  }
]) {
  test(`localizes ${page.path} before handling an unsupported Accept`, async ({
    request
  }) => {
    const headers = {
      accept: 'application/json',
      'accept-language': testLanguages.third,
      cookie: ''
    }
    if (testLanguages.hasPrefix) {
      const redirect = await request.get(page.path, {
        headers,
        maxRedirects: 0
      })
      expect(redirect.status()).toBe(HTTP_REDIRECT)
      expect(new URL(redirect.headers().location ?? '').pathname).toBe(
        page.path === '/'
          ? testLanguages.path(testLanguages.third, '')
          : testLanguages.path(testLanguages.third, page.path)
      )
    } else {
      const direct = await request.get(page.path, { headers, maxRedirects: 0 })
      expect(direct.status()).toBe(page.status)
      expect(direct.headers().location).toBeUndefined()
    }
    const response = await request.get(page.path, { headers })
    expect(response.status()).toBe(page.status)
    expect(response.headers()['content-language']).toBe(
      testLanguages.header(testLanguages.third)
    )
    expect(response.headers()['content-type']).toContain(page.contentType)
  })
}

for (const preference of [
  { accept: 'text/markdown;q=0.9, text/html;q=0.4', expected: 'text/markdown' },
  { accept: 'text/markdown, */*', expected: 'text/markdown' },
  { accept: 'text/*, text/html;q=0', expected: 'text/markdown' },
  { accept: 'text/markdown;q=0, text/html', expected: 'text/html' },
  { accept: 'text/markdown;q=0.2, text/*;q=0.8', expected: 'text/html' },
  { accept: '*/*', expected: 'text/html' }
]) {
  test(`honors Accept ${preference.accept}`, async ({ request }) => {
    const response = await request.get(
      testLanguages.path(testLanguages.alternate, ''),
      {
        headers: { accept: preference.accept }
      }
    )
    expect(response.status()).toBe(HTTP_OK)
    expect(response.headers()['content-type']).toContain(preference.expected)
  })
}

for (const accept of [
  'text/html;q=0, text/markdown;q=0',
  '*/*;q=0',
  'application/json',
  ''
]) {
  test(`rejects unacceptable page representations with Accept ${accept}`, async ({
    request
  }) => {
    const response = await request.get(
      testLanguages.path(testLanguages.alternate, ''),
      {
        headers: { accept }
      }
    )
    expect(response.status()).toBe(HTTP_NOT_ACCEPTABLE)
    expect(response.headers().vary?.toLowerCase().split(/,\s*/u)).toContain(
      'accept'
    )
    expect(response.headers()['cache-control']).toBe('private, no-store')
    expect(await response.text()).toBe('text/html\ntext/markdown\n')
    const head = await request.head(
      testLanguages.path(testLanguages.alternate, ''),
      {
        headers: { accept }
      }
    )
    expect(head.status()).toBe(HTTP_NOT_ACCEPTABLE)
    expect(await head.body()).toHaveLength(0)
  })
}

for (const endpoint of [
  // Build file: the type on Vercel comes from the overrides, checked in the build
  // test; the local preview uses the extension.
  { path: '/llms.txt', contentType: 'text/plain' },
  { path: '/sitemap.xml', contentType: 'application/xml' },
  { path: '/robots.txt', contentType: 'text/plain' },
  { path: '/images/og.png', contentType: 'image/png' },
  { path: '/favicon/favicon.svg', contentType: 'image/svg+xml' }
]) {
  test(`preserves the non-page endpoint ${endpoint.path}`, async ({
    request
  }) => {
    const response = await request.get(endpoint.path, {
      maxRedirects: 0,
      headers: {
        accept: 'text/markdown',
        cookie: '',
        'accept-language': testLanguages.third
      }
    })
    expect(response.status()).toBe(HTTP_OK)
    expect(response.headers()['content-type']).toContain(endpoint.contentType)
    expect(response.headers()['set-cookie']).toBeUndefined()
    expect(response.headers().location).toBeUndefined()
    const body = await response.body()
    expect(body.length).toBeGreaterThan(0)
  })
}

test('localizes an uncached Markdown 404 for unknown URLs', async ({
  request
}) => {
  const response = await request.get(
    testLanguages.path(testLanguages.alternate, '/login.md'),
    {
      maxRedirects: 0,
      headers: {
        accept: 'text/markdown',
        'accept-language': testLanguages.third,
        cookie: `locale=${testLanguages.base}`
      }
    }
  )
  expect(response.status()).toBe(HTTP_NOT_FOUND)
  expect(response.headers()['content-type']).toBe(
    'text/markdown; charset=utf-8'
  )
  expect(response.headers()['content-language']).toBe(
    testLanguages.header(testLanguages.alternate)
  )
  expect(response.headers()['cache-control']).toBe('private, no-store')
  if (
    testLanguages.hasPrefix &&
    testLanguages.base !== testLanguages.alternate
  ) {
    expect(response.headers()['set-cookie']).toBe(
      `locale=${testLanguages.alternate}; Path=/; Max-Age=34560000; SameSite=Lax`
    )
    expect(response.headers().vary?.toLowerCase().split(/,\s*/u)).toContain(
      'cookie'
    )
  } else {
    expect(response.headers()['set-cookie']).toBeUndefined()
  }
  expect(response.headers()['x-robots-tag']).toBe('noindex')
  expect(response.headers().location).toBeUndefined()
  expect(await response.text()).toContain(
    `# ${testLanguages.labels(testLanguages.alternate).missingHeading}`
  )
  const head = await request.head(
    testLanguages.path(testLanguages.alternate, '/login.md'),
    {
      headers: { cookie: `locale=${testLanguages.alternate}` }
    }
  )
  expect(head.status()).toBe(HTTP_NOT_FOUND)
  expect(head.headers()['content-language']).toBe(
    testLanguages.header(testLanguages.alternate)
  )
  expect(head.headers()['set-cookie']).toBeUndefined()
  expect(await head.body()).toHaveLength(0)
})

test('keeps server-function dispatch outside page negotiation', async ({
  request
}) => {
  const response = await request.get('/_server/agent-readiness-missing', {
    maxRedirects: 0,
    headers: { accept: 'text/markdown' }
  })
  expect(response.status()).toBe(HTTP_NOT_FOUND)
  expect(response.headers()['content-type'] ?? '').not.toContain(
    'text/markdown'
  )
  expect(response.headers().location).toBeUndefined()
  expect(await response.text()).not.toContain('](/llms.txt)')
})
