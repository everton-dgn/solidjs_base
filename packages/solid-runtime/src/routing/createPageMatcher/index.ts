import {
  createRouter,
  type RouteDefinition,
  type RouteInfo
} from '@solidjs/router'

import { delocalizePathname } from '#solid-runtime/i18n/urls/index.ts'

import type { StaticRoute } from '../walkStaticRoutes/types.ts'

type ConvertOptions = {
  route: StaticRoute
  parent: string
  identities: WeakMap<object, string>
}

type PageMatch = { info?: RouteInfo; pattern: string }

type PageMatcher = {
  match: (path: string) => readonly PageMatch[]
  // The path of the route file, which tells apart two routes that share a
  // pattern.
  identify: (info: RouteInfo) => string | undefined
}

function toDefinition({
  route,
  parent,
  identities
}: ConvertOptions): RouteDefinition {
  const path =
    `${parent}/${route.path}`.replaceAll(/\/+/gu, '/').replace(/\/$/u, '') ||
    '/'
  const definition = route.$$route?.require().route
  const info = { ...definition?.info }
  identities.set(info, path)
  return {
    path: route.path,
    matchFilters: definition?.matchFilters,
    info,
    children: route.children?.map(child =>
      toDefinition({ route: child, parent: path, identities })
    )
  }
}

// WHY: a route file that imports the router of the application closes an import
// cycle when the routes are not code-split. This router comes from the manifest.
export function createPageMatcher(routes: readonly StaticRoute[]): PageMatcher {
  const identities = new WeakMap<object, string>()
  const router = createRouter({
    routes: routes.map(route => toDefinition({ route, parent: '', identities }))
  })
  return {
    match: path => router.match(delocalizePathname(path)),
    identify: info => identities.get(info)
  }
}
