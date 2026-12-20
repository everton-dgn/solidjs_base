type PageHref = { href: string; base: string | URL }

// WHY: "..//host/path" resolves to the path "//host/path" of the same site, but
// a browser reads that path, without its origin, as the address of another one.
export function resolvePageHref({ href, base }: PageHref): string {
  const { pathname, search, hash } = new URL(href, base)
  return `${pathname.replace(/^\/{2,}/u, '/')}${search}${hash}`
}
