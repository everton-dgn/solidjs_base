import type {
  EnvironmentModuleNode,
  HtmlTagDescriptor,
  Plugin
} from 'vite-plus'

import { readFontAssets } from './assets.ts'
import type { FontAssets, FontOptions } from './types.ts'

const MODULE_ID = 'virtual:solid-app/fonts'
const RESOLVED_ID = '\0solid-app:fonts'

// A browser sends the path encoded, and the options give it as written.
function pathnameOf(url: string): string {
  return new URL(url, 'http://localhost').pathname
}

export function fontsPlugin(options: FontOptions): Plugin | undefined {
  if (options.fonts === undefined) return undefined
  if (!Array.isArray(options.fonts)) {
    throw new TypeError(
      'defineSolidApp fonts: fonts must be an array of family descriptors.'
    )
  }
  if (options.fonts.length === 0) return undefined
  let assets: Promise<FontAssets>
  let base = '/'
  let assetsDir = 'assets'
  let isBuild = false
  // The files of the last read that worked, so a save that fails, as while an
  // editor replaces a font, does not stop the next one from being read.
  let watched: readonly string[] = []
  const read = async (): Promise<FontAssets> => {
    const result = await readFontAssets({ ...options, base, assetsDir })
    watched = result.files
    return result
  }

  return {
    name: 'solid-app:fonts',
    async configResolved(config) {
      ;({ base } = config)
      ;({ assetsDir } = config.build)
      isBuild = config.command === 'build'
      assets = read()
      await assets
    },
    async buildStart() {
      const result = await assets
      for (const file of result.files) this.addWatchFile(file)
      if (isBuild && this.environment.name === 'client') {
        for (const asset of result.assets) {
          this.emitFile({
            type: 'asset',
            fileName: asset.fileName,
            source: asset.source
          })
        }
      }
    },
    resolveId: id => (id === MODULE_ID ? RESOLVED_ID : undefined),
    async load(id): Promise<string | undefined> {
      if (id !== RESOLVED_ID) return undefined
      const { stylesheet, preloads } = await assets
      return `export const stylesheet = ${JSON.stringify(stylesheet)}; export const preloads = ${JSON.stringify(preloads)}`
    },
    async transformIndexHtml(): Promise<HtmlTagDescriptor[] | undefined> {
      if (options.ssr !== false) return undefined
      const { stylesheet, preloads } = await assets
      const tags: HtmlTagDescriptor[] = [
        { tag: 'link', attrs: { rel: 'stylesheet', href: stylesheet } },
        ...preloads.map(({ href, type }) => ({
          tag: 'link',
          attrs: {
            rel: 'preload',
            href,
            as: 'font',
            type,
            crossorigin: 'anonymous'
          }
        }))
      ]
      return tags
    },
    configureServer(server) {
      // Serve external CSS even in development; importing CSS through JS would
      // make Vite inject a style element instead of preserving this contract.
      // oxlint-disable-next-line eslint/max-params -- Connect invokes middleware with request, response and next.
      server.middlewares.use((request, response, next) => {
        void (async () => {
          try {
            const result = await assets
            const pathname = pathnameOf(request.url ?? '/')
            const asset = result.assets.find(
              item => pathname === pathnameOf(`${base}${item.fileName}`)
            )
            if (!asset) {
              next()
              return
            }
            response.setHeader('Content-Type', asset.type)
            response.setHeader('Cache-Control', 'no-cache')
            response.end(asset.source)
          } catch (error) {
            // oxlint-disable-next-line node/callback-return -- The async middleware ends immediately after forwarding the error.
            next(error)
          }
        })()
      })
    },
    // WHY: handleHotUpdate does not run for a file that was removed and created
    // again, as a checkout of another branch can do.
    async hotUpdate({
      type,
      file,
      server
    }): Promise<EnvironmentModuleNode[] | undefined> {
      if (type === 'delete' || !watched.includes(file)) return undefined
      // Vite calls the hook for each environment, and one read serves them all.
      if (this.environment.name !== 'client') return []
      assets = read()
      await assets
      for (const environment of Object.values(server.environments)) {
        const module = environment.moduleGraph.getModuleById(RESOLVED_ID)
        if (module) environment.moduleGraph.invalidateModule(module)
      }
      server.ws.send({ type: 'full-reload' })
      return []
    }
  }
}
