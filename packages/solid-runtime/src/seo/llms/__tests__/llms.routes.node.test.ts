import { SITE } from '@testing/seo/site.ts'
import type { FileRouteTreeEntry } from 'virtual:file-routes'

import { createLlms } from '../index.ts'

type RouteOptions = { path: string; info: object }
type Manifest = { pageRoutes?: FileRouteTreeEntry[] }

const FULL_PAGE = {
  path: '/llms-full.txt',
  title: 'Full pages',
  description: 'Complete documents',
  section: 'Optional',
  isOptional: true
}

const { manifest } = vi.hoisted((): { manifest: Manifest } => ({
  manifest: {}
}))
vi.mock(import('virtual:file-routes'), () => ({
  get pageRoutes() {
    return manifest.pageRoutes ?? []
  },
  default: []
}))

function page({ path, info }: RouteOptions): FileRouteTreeEntry {
  return {
    id: path,
    path,
    page: true,
    $$route: { require: () => ({ route: { info } }) }
  }
}

async function readIndex(get: () => Promise<Response>): Promise<string> {
  const response = await get()
  return response.text()
}

describe('llms.txt without the router of the application', () => {
  afterEach(() => {
    delete manifest.pageRoutes
  })

  it('matches the pages of the manifest that loads after the route', async () => {
    const get = createLlms({ site: SITE, fullPage: FULL_PAGE })
    manifest.pageRoutes = [
      page({
        path: '/about',
        info: { seo: { title: 'About' }, llms: true, markdown: true }
      }),
      page({ path: '/plain', info: { seo: { title: 'Plain' }, llms: true } })
    ]
    const text = await readIndex(get)
    expect(text).toContain('/de/about.md)')
    expect(text).toContain('/de/plain)')
    expect(text).toContain('/llms-full.txt)')
  })

  it('announces no aggregate for a page with parameters', async () => {
    const get = createLlms({
      site: SITE,
      fullPage: FULL_PAGE,
      pages: [
        {
          path: '/blog/first',
          title: 'First',
          description: 'A post',
          section: 'Posts',
          isOptional: false
        }
      ]
    })
    manifest.pageRoutes = [
      page({ path: '/blog/:slug', info: { markdown: true } })
    ]
    const text = await readIndex(get)
    expect(text).toContain('/de/blog/first.md)')
    expect(text).not.toContain('/llms-full.txt)')
  })
})
