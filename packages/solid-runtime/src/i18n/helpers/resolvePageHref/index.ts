import { collapseLeadingSlashes } from '../collapseLeadingSlashes/index.ts'

type PageHref = { href: string; base: string | URL }

export function resolvePageHref({ href, base }: PageHref): string {
  const { pathname, search, hash } = new URL(href, base)
  return `${collapseLeadingSlashes(pathname)}${search}${hash}`
}
