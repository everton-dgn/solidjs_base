// WHY: a URL parser turns "/..//host/path" into the path "//host/path" of the
// same site, but a browser reads that path, without its origin, as the address
// of another one.
export function collapseLeadingSlashes(href: string): string {
  return href.replace(/^\/{2,}/u, '/')
}
