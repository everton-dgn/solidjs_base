import { localizeHref, resolveLocalizedHref } from '../index.ts'

// A project whose base locale has no prefix: the compiler returns the path as
// the URL parser wrote it.
vi.mock(import('virtual:solid-app/locale'), async importOriginal => ({
  ...(await importOriginal()),
  localizeHref: (href: string) => {
    const { pathname, search, hash } = new URL(href, 'http://localhost')
    return `${pathname}${search}${hash}`
  }
}))

describe('localized URLs of a locale without a prefix', () => {
  it.each([
    '/..//evil.example/x',
    '/.//evil.example/x',
    '/%2e%2e//evil.example/x'
  ])('keeps %s inside the site', href => {
    expect(localizeHref({ href, locale: 'fr' })).toBe('/evil.example/x')
    expect(resolveLocalizedHref({ href, locale: 'fr' })).toBe('/evil.example/x')
  })
})
