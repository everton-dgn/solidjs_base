import { createPageMatcher } from '#solid-runtime/routing/createPageMatcher/index.ts'
import type { StaticRoute } from '#solid-runtime/routing/walkStaticRoutes/types.ts'

export function matchSitemapRoute(
  routes: readonly StaticRoute[]
): (path: string) => string | undefined {
  const { match, identify } = createPageMatcher(routes)
  return path => {
    const info = match(path).at(-1)?.info
    return info ? identify(info) : undefined
  }
}
