import type { IconCustomizer } from '@evertondgn/vite-plugin-solid-icons'
import type { Options as SolidPluginOptions } from '@solidjs/vite-plugin'
import type { FileRoutesOptions } from 'filesystem-routing/vite'
import type { NitroConfig, NitroModuleInput, PublicAssetDir } from 'nitro/types'
import type { PluginOption, UserConfig } from 'vite-plus'

import type { FontFamily } from '../fonts/types.ts'
import type { MarkdownOptions } from '../publication/options.ts'
import type { SeoOptions } from '../seo-module.ts'
import type { SolidTestSettings } from '../vitest/types.ts'

type StaticSecurityHeaders = Record<
  | 'strict-transport-security'
  | 'x-content-type-options'
  | 'cross-origin-resource-policy',
  string
>

type E2eOptions = { middleware?: string; routes?: string }

type WorkspaceOptions = { dependsOn: string[]; inputs: string[] }

type RouteOptions = Pick<FileRoutesOptions, 'extensions' | 'codeSplitting'> & {
  // The declarations of the routes, relative to the application, or false to write none.
  types?: string | false
}

type StaticAssetDir = PublicAssetDir & { baseURL: string }

type RouteRule = NonNullable<NitroConfig['routeRules']>[string]

// What a build without a server can publish as files.
type StaticSeoOptions = Omit<SeoOptions, 'sitemap' | 'markdown'> & {
  sitemap?: false | { static: true }
  markdown?: false | (MarkdownOptions & { static: true })
}

type SharedOptions = {
  // The other options of the plugin belong to the preset, which reads them from
  // ssr, middleware, serverSetup and diagnostics.
  solidPlugin?: Omit<
    SolidPluginOptions,
    'ssr' | 'start' | 'serverFunctions' | 'diagnostics'
  >
  routes?: RouteOptions
  customizeIcon?: IconCustomizer
  diagnostics?: boolean
  fonts?: readonly FontFamily[]
  i18nPlugin?: false
  language?: string
  root: string
  icons?: Record<string, string>
  extend?: (
    context: ExtensionContext
  ) => SolidAppExtension | Promise<SolidAppExtension>
  workspace?: WorkspaceOptions
  tasks?: Record<string, RunTask>
  test?: SolidTestSettings
}

export type RunTask = NonNullable<
  NonNullable<UserConfig['run']>['tasks']
>[string]

export type ExtensionContext = { target: 'app' | 'test'; mode: string }

export type SolidAppExtension = {
  plugins?: PluginOption[]
  nitroModules?: NitroModuleInput[]
}

export type ServerAppOptions = SharedOptions & {
  ssr?: true
  middleware?: string
  serverSetup?: string
  e2e?: E2eOptions
  publicAssets?: StaticAssetDir[]
  staticPaths?: string[]
  routeRules?: Record<string, RouteRule>
} & (
    | {
        output?: 'vercel'
        securityHeaders: StaticSecurityHeaders
        seo?: SeoOptions | false
      }
    | {
        output: 'static'
        seo?: StaticSeoOptions | false
        securityHeaders?: never
        staticPaths?: never
        routeRules?: never
        serverSetup?: never
      }
  )

export type ClientAppOptions = SharedOptions & {
  ssr: false
  e2e?: Pick<E2eOptions, 'routes'>
}

export type SolidAppOptions = ServerAppOptions | ClientAppOptions

export type StaticBuild = {
  options: { static?: boolean; output: { dir: string; publicDir: string } }
}
