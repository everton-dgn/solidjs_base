import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { lazyPlugins, type PluginOption } from 'vite-plus'

import { fontsPlugin } from '../fonts/index.ts'
import { hasI18n, I18N_SETTINGS } from '../has-i18n.ts'
import { localeModule } from '../locale-module.ts'
import type { publicationBuild } from '../publication/index.ts'
import { seoModule } from '../seo-module.ts'
import { ROUTE_TYPES_FILE } from './route-types.ts'
import { staticOutput, staticBuildPlugin } from './static-output.ts'
import { staticFilePaths } from './static-paths.ts'
import type {
  ExtensionContext,
  ServerAppOptions,
  SolidAppExtension,
  SolidAppOptions
} from './types.ts'

type PluginModules = Awaited<ReturnType<typeof loadPluginModules>>
type TargetInput = { options: SolidAppOptions; mode: string }
type ServerTargetInput = { options: ServerAppOptions; mode: string }
type ExtensionInput = TargetInput & Pick<ExtensionContext, 'target'>
type PluginSetup = {
  i18n: PluginOption[]
  modules: PluginModules
  extension: SolidAppExtension
  options: SolidAppOptions
  mode: string
}
type IconsInput = { modules: PluginModules; options: SolidAppOptions }
type RoutesInput = IconsInput & { directory?: string }

// The plugins are imported only when Vite really runs. vp lint, fmt, check,
// staged and the editor tooling read the config without paying that cost or
// getting the Nitro start-up logs on stdout.
async function loadPluginModules() {
  const [solid, routing, icons] = await Promise.all([
    import('@solidjs/vite-plugin'),
    import('filesystem-routing/vite'),
    import('@evertondgn/vite-plugin-solid-icons')
  ])
  return {
    solid: solid.default,
    fileRoutes: routing.fileRoutes,
    solidIcons: icons.solidIcons
  }
}

async function readExtension({
  options,
  target,
  mode
}: ExtensionInput): Promise<SolidAppExtension> {
  return (await options.extend?.({ target, mode })) ?? {}
}

// Left out, the Solid plugin serves /__solid/diagnostics in development when
// the application declares @solidjs/diagnostics.
function sharedSolidOptions({ diagnostics, solidPlugin }: SolidAppOptions) {
  return {
    ...solidPlugin,
    ...(diagnostics === undefined ? {} : { diagnostics })
  }
}

// The fixture routes of the e2e build get no types.
function routesPlugin({ modules, options, directory }: RoutesInput) {
  const { types = ROUTE_TYPES_FILE, ...routes } = options.routes ?? {}
  return modules.fileRoutes({
    ...routes,
    ...(directory ? { dir: directory } : { types }),
    httpMethods: true
  })
}

async function i18nPlugins(options: SolidAppOptions): Promise<PluginOption[]> {
  if (options.i18nPlugin === false || !hasI18n(options.root)) return []
  const { i18nPlugin } = await import('../i18n/i18nPlugin/index.ts')
  return i18nPlugin({
    isStatic: options.ssr !== false && options.output === 'static'
  })
}

// The locales come from the same file as the Paraglide compiler, so the rules
// of the published Markdown follow a new locale without another option. An
// application without Paraglide publishes no locale folder.
async function readLocales(root: string): Promise<string[]> {
  let source: string
  try {
    source = await readFile(path.join(root, I18N_SETTINGS), 'utf8')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return []
    }
    throw new Error(
      `defineSolidApp: cannot read the locales from ${I18N_SETTINGS}.`,
      { cause: error }
    )
  }
  let settings: unknown
  try {
    settings = JSON.parse(source)
  } catch (error) {
    throw new Error(
      `defineSolidApp: cannot read the locales from ${I18N_SETTINGS}.`,
      { cause: error }
    )
  }
  const locales =
    settings !== null && typeof settings === 'object' && 'locales' in settings
      ? settings.locales
      : undefined
  if (
    !Array.isArray(locales) ||
    !locales.every(locale => typeof locale === 'string')
  ) {
    throw new Error(
      `defineSolidApp: ${I18N_SETTINGS} must list its locales as strings.`
    )
  }
  return locales
}

// WHY: the plugin resolves a folder against the root of Vite, the folder where
// Vite runs. The folders of the icons option resolve from options.root, as the
// icons-generate task reads them, also when Vite runs from another folder.
function iconsPlugin({ modules, options }: IconsInput) {
  return modules.solidIcons({
    collections: Object.fromEntries(
      Object.entries(options.icons ?? {}).map(([name, folder]) => [
        name,
        path.resolve(options.root, folder)
      ])
    ),
    customizeIcon: icon => {
      icon.attributes['aria-hidden'] = 'true'
      return options.customizeIcon?.(icon)
    }
  })
}

function staticHeaders(
  securityHeaders: NonNullable<ServerAppOptions['securityHeaders']>
) {
  return {
    'strict-transport-security': securityHeaders['strict-transport-security'],
    'x-content-type-options': securityHeaders['x-content-type-options'],
    'cross-origin-resource-policy':
      securityHeaders['cross-origin-resource-policy']
  }
}

type ServerRulesInput = { options: ServerAppOptions; locales: string[] }

function serverRouteRules({ options, locales }: ServerRulesInput) {
  if (options.output === 'static') return {}
  const { securityHeaders } = options
  const headers = staticHeaders(securityHeaders)
  return {
    ...Object.fromEntries(
      staticFilePaths({ options, locales }).map(staticPath => [
        staticPath,
        { headers }
      ])
    ),
    ...options.routeRules
  }
}
function clientPlugins({
  i18n,
  modules,
  extension,
  options,
  mode
}: PluginSetup): PluginOption[] {
  const e2eRoutes = mode === 'e2e' ? options.e2e?.routes : undefined
  return [
    localeModule(options),
    fontsPlugin(options),
    ...(extension.plugins ?? []),
    ...i18n,
    iconsPlugin({ modules, options }),
    modules.solid({ ...sharedSolidOptions(options), ssr: false }),
    routesPlugin({ modules, options, directory: e2eRoutes })
  ]
}

function hasStaticMarkdown(options: ServerAppOptions): boolean {
  return (
    typeof options.seo === 'object' &&
    typeof options.seo.markdown === 'object' &&
    options.seo.markdown.static === true
  )
}
async function createPublication(options: ServerAppOptions) {
  const features = typeof options.seo === 'object' ? options.seo : {}
  const isEnabled =
    hasStaticMarkdown(options) ||
    typeof features.llms === 'object' ||
    typeof features.sitemap === 'object'
  let publication: ReturnType<typeof publicationBuild> | undefined
  if (isEnabled) {
    const { publicationBuild } = await import('../publication/index.ts')
    publication = publicationBuild({
      features,
      isStatic: options.output === 'static'
    })
  }
  return publication
}
async function serverPlugins({
  options,
  mode
}: ServerTargetInput): Promise<PluginOption[]> {
  const [modules, { nitro }, extension, locales, i18n] = await Promise.all([
    loadPluginModules(),
    import('nitro/vite'),
    readExtension({ options, target: 'app', mode }),
    options.output === 'static' || hasStaticMarkdown(options)
      ? readLocales(options.root)
      : [],
    i18nPlugins(options)
  ])
  const isE2e = mode === 'e2e'
  const middleware = isE2e
    ? (options.e2e?.middleware ?? options.middleware)
    : options.middleware
  const e2eRoutes = isE2e ? options.e2e?.routes : undefined
  // WHY: Solid checks this path exists before the static plugin substitutes its wrapper.
  const startMiddleware =
    middleware ?? (options.output === 'static' ? 'package.json' : undefined)
  const publication = await createPublication(options)
  return [
    localeModule(options),
    fontsPlugin(options),
    seoModule({ root: options.root, mode, seo: options.seo }),
    ...(publication ? [publication.plugin] : []),
    ...(options.output === 'static'
      ? [staticBuildPlugin({ root: options.root, middleware })]
      : []),
    ...(extension.plugins ?? []),
    ...i18n,
    iconsPlugin({ modules, options }),
    modules.solid({
      ...sharedSolidOptions(options),
      start: startMiddleware ? { middleware: startMiddleware } : {},
      ssr: true,
      serverFunctions: options.serverSetup
        ? { serverSetup: options.serverSetup }
        : true
    }),
    routesPlugin({ modules, options, directory: e2eRoutes }),
    // The Vercel function runs the Node of engines.node. The SSR stays on
    // Node until Bun keeps the contracts of Response and of the failure log.
    nitro({
      serverEntry: false,
      preset: options.output ?? 'vercel',
      ...(await staticOutput({ options, locales, directory: e2eRoutes, mode })),
      modules: [
        ...(publication ? [publication.module] : []),
        ...(extension.nitroModules ?? [])
      ],
      // Nitro already registers the assetsDir of Vite, which serves /assets/.
      publicAssets: options.publicAssets ?? [],
      // Vercel serves assets outside the response middleware. Static hosts
      // supply their own headers at deployment.
      routeRules: serverRouteRules({ options, locales })
    })
  ]
}

// A client-only application does not import Nitro.
export function appPlugins({
  options,
  mode
}: TargetInput): PluginOption[] | undefined {
  return lazyPlugins(async () => {
    if (options.ssr !== false) return serverPlugins({ options, mode })
    const [modules, extension, i18n] = await Promise.all([
      loadPluginModules(),
      readExtension({ options, target: 'app', mode }),
      i18nPlugins(options)
    ])
    return clientPlugins({ modules, extension, options, mode, i18n })
  })
}

// WHY: called once per test project, because each project starts its own Vite
// server and a plugin instance keeps the state of the server that resolved it
// last.
export function testPlugins({
  options,
  mode
}: TargetInput): PluginOption[] | undefined {
  return lazyPlugins(async () => {
    const [modules, extension, i18n] = await Promise.all([
      loadPluginModules(),
      readExtension({ options, target: 'test', mode }),
      i18nPlugins(options)
    ])
    return [
      localeModule(options),
      fontsPlugin(options),
      ...(options.ssr === false
        ? []
        : [seoModule({ root: options.root, mode, seo: options.seo })]),
      ...(extension.plugins ?? []),
      ...i18n,
      iconsPlugin({ modules, options }),
      modules.solid({
        ...sharedSolidOptions(options),
        ...(options.ssr === false ? {} : { serverFunctions: true })
      }),
      routesPlugin({ modules, options })
    ]
  })
}
