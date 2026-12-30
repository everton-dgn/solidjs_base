import type { MarkdownMatch } from '../markdown/types.ts'
import type { SeoSite } from '../types.ts'
import type { LlmsRouterMetadata } from './router.d.ts'

type LlmsMatch = MarkdownMatch & { info?: LlmsRouterMetadata }
export type LlmsRouter = { match: (url: string) => readonly LlmsMatch[] }

export type LlmsSelection = {
  shouldInclude: boolean
  section: string
  isOptional: boolean
}

export type LlmsPage = {
  path: string
  title: string
  description: string
  section: string
  isOptional: boolean
}

export type LlmsOptions = {
  site: SeoSite
  // Only for a router with routes or options of its own. Without it, the pages
  // match against the route files.
  router?: LlmsRouter
  notes?: readonly string[]
  pages?: readonly LlmsPage[]
  fullPage?: LlmsPage
  cacheControl?: string
}
