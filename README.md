[![CI workflow status](https://github.com/everton-dgn/solidjs_base/actions/workflows/ci.yml/badge.svg)](https://github.com/everton-dgn/solidjs_base/actions/workflows/ci.yml)
[![Node version that the packages require](https://img.shields.io/node/v/@evertondgn/solid-tooling)](packages/solid-tooling/docs/limits.md#requirements)
[![MIT license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

# Solid Base

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/hero-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/readme/hero-light.webp" />
  <img src="docs/assets/readme/hero-light.webp" alt="Solid Base for SolidJS 2 and Vite+: one foundation for languages, theme, server protection, SEO, assets and tooling, installed as solid-tooling and solid-runtime." width="800" />
</picture>

**Build your Solid app. Stop rebuilding its foundation.**

Solid Base is three npm packages for SolidJS 2 apps on
[Vite+](https://viteplus.dev/guide/), and a generator that starts a new app with
them. The tooling supplies the whole `vite.config.ts`, lint rules, test projects
and Git hooks of your app. The runtime adds security headers with a nonce CSP,
private server errors, links that keep the language, a theme set before
hydration, and SEO and Markdown publication, one import at a time. Your app
keeps its pages, components, content and backend adapters.

| Package                                                                                                                                                                                                                                  | What your app gets                                                                                                                                     | Install                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| [`@evertondgn/solid-tooling`](packages/solid-tooling/README.md) [![solid-tooling version](https://img.shields.io/npm/v/@evertondgn/solid-tooling?label=%20)](packages/solid-tooling/CHANGELOG.md)                                        | The whole `vite.config.ts`, lint rules, test projects and Git hooks, as one dev dependency                                                             | `vp add -D @evertondgn/solid-tooling`                                                                                           |
| [`@evertondgn/solid-runtime`](packages/solid-runtime/README.md) [![solid-runtime version](https://img.shields.io/npm/v/@evertondgn/solid-runtime?label=%20)](packages/solid-runtime/CHANGELOG.md)                                        | Security headers with a nonce CSP, private server errors, links that keep the language, a theme set before hydration, and SEO and Markdown publication | `vp add @evertondgn/solid-runtime`                                                                                              |
| [`@evertondgn/vite-plugin-solid-icons`](packages/vite-plugin-solid-icons/README.md) [![icons plugin version](https://img.shields.io/npm/v/@evertondgn/vite-plugin-solid-icons?label=%20)](packages/vite-plugin-solid-icons/CHANGELOG.md) | Every icon of an Iconify collection or of your own SVG folder, imported by name as a typed component, with only the icons you use in the bundle        | Loaded by the tooling, or [installed alone](packages/vite-plugin-solid-icons/README.md#install) in any Vite+ app with SolidJS 2 |
| [`@evertondgn/create-solid`](packages/create-solid/README.md) [![generator version](https://img.shields.io/npm/v/@evertondgn/create-solid?label=%20)](https://www.npmjs.com/package/@evertondgn/create-solid)                            | A new app from the boilerplate, with the rendering mode, features, languages and package manager you choose                                            | `bunx @evertondgn/create-solid@latest`                                                                                          |

Start a new app with the generator and answer its questions
([installation guide](packages/create-solid/docs/installation.md)):

```bash
bunx @evertondgn/create-solid@latest
```

In an app you already have, install the tooling for development and the runtime
for the app:

```bash
vp add -D @evertondgn/solid-tooling
vp add @evertondgn/solid-runtime
```

The [boilerplate app](apps/boilerplate/README.md) is a complete SolidJS 2 app
built on the packages to test them; it is never published or deployed. Pick a
path in the [quick start](#quick-start).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/fix-once-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/readme/fix-once-light.webp" />
  <img src="docs/assets/readme/fix-once-light.webp" alt="Copied configs drift between apps A, B and C. On Solid Base, thin app configs take one shared fix through vp run update-base." width="800" />
</picture>

## Why it exists

Solid Base started as a starter app,
[boilerplate_solidjs](https://github.com/everton-dgn/boilerplate_solidjs). Each
new SolidJS app copied it, with its Vite config, lint rules, test setup, Git
hooks, security headers and SEO code:
[945 lines of configuration in five files](https://github.com/everton-dgn/boilerplate_solidjs/tree/61454937472d0faa1b4fab985fd7c5da968aa9a6).
Then the copies drifted, and a fix to the base had to be made again by hand in
every app.

Now a fix lands once, in a package version, and each app takes it by
[updating the packages](#update-the-packages). This is the whole
`vite.config.ts` of a client-only app, the
[client-only fixture](fixtures/apps/client-only/vite.config.ts) without its
`fonts` block:

```ts
import { defineSolidApp } from '@evertondgn/solid-tooling/vite'

export default defineSolidApp({
  root: import.meta.dirname,
  icons: { scenario: './src/assets/icons' },
  ssr: false
})
```

On 2026-11-17, a copy with this config and the 0.8.0 packages from npm built to
`dist/index.html` and one 67.84 kB JavaScript file, with no Nitro or server
bundle. The table shows what a package version can fix and what stays in your
app:

| The packages maintain                                                           | Your application owns                                      |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Lint, formatting, TypeScript, Vitest, Playwright, Knip, Stylelint and Git hooks | Code, tests, paths and overrides                           |
| Locale mechanics, catalog generation and theme behavior                         | Messages, locale selection, UI and palette                 |
| Middleware, error protection and publication admission                          | Header policy, public text, backend adapters and data      |
| SEO factories, the icons plugin and font loading                                | Editorial metadata, source registries, assets and licenses |

When the defaults do not fit, `defineSolidApp` takes extra plugins through
`extend`, replaces tasks by name through `tasks`, and accepts route rules,
public assets and static paths, without forking the preset. See the
[application config guide](packages/solid-tooling/docs/app-config.md).

## Before you adopt it

> [!IMPORTANT]
> Solid Base is young. The first package version reached npm on 2026-11-12, and
> 0.11.0 on 2026-11-28. Below 1.0.0, a breaking change raises the minor version.
> The packages pin the versions they are tested with, so update them together
> and read the
> [release notes](https://github.com/everton-dgn/solidjs_base/releases) first
> ([versions](packages/solid-tooling/docs/limits.md#versions)).

| You need               | Solid Base expects                                                                                                                                                                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node                   | The range in `engines.node` of each package manifest, shown by the Node badge above                                                                                                                                                                             |
| Vite+                  | `vite-plus` at the exact version of the peer in the [tooling](packages/solid-tooling/package.json) and [icons plugin](packages/vite-plugin-solid-icons/package.json) manifests                                                                                  |
| Solid                  | `solid-js`, `@solidjs/web` and `@solidjs/router` at the exact versions of the peers in the [runtime](packages/solid-runtime/package.json) manifest; the icons plugin needs the same `@solidjs/web`                                                              |
| A host for SSR         | Vercel's output format: Nitro uses its `vercel` preset, or prerenders the pages for a static host with `output: 'static'`. A client-only build (`ssr: false`) writes a static `dist/` with no server ([applications with no server](docs/tooling/no-server.md)) |
| A folder layout        | The boilerplate layout, for the full preset, the test presets, Knip and the CSS policy. The lint and format presets need none ([known limits](packages/solid-tooling/docs/limits.md#known-limits))                                                              |
| Room in `node_modules` | The tooling installs the tools of features you do not use: 8.41% more `node_modules` with Bun's hoisted linker, in the [ADR 0027 measurement](docs/ADRs/0027-packaged-tool-dependencies.md)                                                                     |

There is no eject command. Each runtime feature is a separate import, so you can
replace one at a time with your own code. More answers are in
[Questions before you adopt it](#questions-before-you-adopt-it).

## Quick start

Install the global [Vite+](https://viteplus.dev/guide/) CLI (`vp`) first, then
pick the path that fits:

1. [Start a new app with the generator](packages/create-solid/README.md): answer
   its questions and get an app with the features you choose.
2. [Add the packages to an existing app](#add-the-packages-to-an-existing-app):
   the lint and format presets need one dev dependency and two keys of your
   Vite+ config.
3. [Start a new app from a fixture](#start-a-new-app-from-a-fixture): copy a
   minimal app that CI installs from the packed tarballs.
4. [See the complete app](#see-the-complete-app): clone this repository and run
   the boilerplate app.

[Update the packages](#update-the-packages) is for an app that already uses
them.

### Add the packages to an existing app

To adopt only the lint and format presets, install only the tooling
(`vp add -D @evertondgn/solid-tooling`) and add two keys to your Vite+ config.
This is the whole config of the
[lint consumer fixture](fixtures/consumer/vite.config.ts):

```ts
import { fmt } from '@evertondgn/solid-tooling/fmt'
import { lint } from '@evertondgn/solid-tooling/lint'
import { defineConfig } from 'vite-plus'

export default defineConfig({ fmt, lint })
```

With Bun, set `"trustedDependencies": []` in your `package.json` before you
install. Otherwise the postinstall of Lefthook, which comes with the tooling,
can create a sample config or change your Git hooks
([Git hooks](packages/solid-tooling/docs/commits-and-hooks.md)).

The lint preset treats warnings as errors and turns on type-aware rules, so
expect reports on the first run. In `src/`, it also refuses `console` and allows
`fetch` in one module only. Turn off what does not fit in `lint.overrides`
([changing the preset](packages/solid-tooling/docs/lint.md#changing-the-preset)).

For the whole preset, with Vite+ and the Solid dependencies your app imports
already installed, add the tooling for development and the runtime for the app:

```bash
vp add -D @evertondgn/solid-tooling
vp add @evertondgn/solid-runtime
```

Use the versions and layout in the
[requirements](packages/solid-tooling/docs/limits.md#requirements). Write
`vite.config.ts` with `defineSolidApp`, as in the
[client-only copy](#start-a-new-app-from-a-fixture). For SSR, the
[SSR fixture's `vite.config.ts`](fixtures/apps/ssr-plain/vite.config.ts) adds
the header policy, the server error setup, the middleware and SEO. The
[application config guide](packages/solid-tooling/docs/app-config.md) covers
each option.

To add only the icons plugin to a Vite+ app with SolidJS 2, follow the
[plugin's install and setup steps](packages/vite-plugin-solid-icons/README.md#install).
Apps on the tooling skip that step: `defineSolidApp` already loads the plugin.

### Start a new app from a fixture

The three fixtures are minimal apps that CI installs from the packed tarballs:
[client-only](fixtures/apps/client-only), [SSR](fixtures/apps/ssr-plain) and
[translated SSR](fixtures/apps/ssr-i18n). Copy the folder of the closest one, at
the tag of the version you install, to a new project outside this repository.
[Start an application from a fixture](docs/start-from-a-fixture.md) lists the
changes, the build they gave and the scaffolding to replace.

### See the complete app

```bash
git clone https://github.com/everton-dgn/solidjs_base.git
cd solidjs_base
vp install
vp run build
cd apps/boilerplate
vp run dev
```

Open `http://127.0.0.1:3000/`: the app's `.env` sets that host and port. The
[boilerplate app section](#the-boilerplate-app) lists what it shows.

### Update the packages

From the version after 0.11.0 on, one command of the installed tooling updates
the tooling, the runtime and the icons plugin together with the versions they
were tested with, such as Solid, the router, Vite+ and the overrides:

```bash
vp run update-base --dry-run
vp run update-base
```

The first line only prints the changes. The second writes them, installs, and
compares what was installed. `--to <version>` picks another version. It writes
nothing when a step needs your decision, such as a patch for an older version
([what it checks](packages/solid-tooling/docs/app-config.md#updating-the-packages)).

Follow the [manual update](docs/manual-update.md) when the app is on 0.11.0 or
earlier, uses only the icons plugin, declares the versions in a `catalog:` or
sits in a monorepo. Read the
[release notes](https://github.com/everton-dgn/solidjs_base/releases) first: a
breaking change can ask for a new Node version. Do not raise `solid-js` alone,
because the newest Solid can be newer than the one the packages were tested
with.

## See it work

Both runs below used the 0.8.0 packages from npm, on 2026-11-17, in copies of
the [fixtures](#start-a-new-app-from-a-fixture). File paths are shortened.

### A typo in an icon name stops the build

Icons are imported by name, and the name is checked when the app builds and when
it type-checks:

```ts
// src/typo.ts
import { Githb } from 'icon:hugeicons'

export const icon = Githb
```

```text
$ vp build
[plugin vite-plugin-solid-icons] src/typo.ts:1:9
RolldownError: "Githb" is not an icon of 'icon:hugeicons'. Did you mean Github?
1: import { Githb } from 'icon:hugeicons'
            ^

$ vp check
  x typescript(TS2724): '"icon:hugeicons"' has no exported member named 'Githb'. Did you mean 'Github'?
```

The
[icons plugin README](packages/vite-plugin-solid-icons/README.md#build-errors-that-name-the-icon)
lists the other errors that name the icon.

### Every page response gets security headers and a new nonce

The [SSR fixture](fixtures/apps/ssr-plain) passes the runtime's header policy to
`defineSolidApp` and builds. Its production preview answers a page request with
eight security headers and a content security policy whose script nonce changes
on every request. Two lines that come from the fixture and the preview server
are cut from the output:

```text
$ curl -sI http://127.0.0.1:4417/
HTTP/1.1 200
content-security-policy: default-src 'self'; style-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; script-src 'nonce-2Dq3lGgPyraw4bycVilbMw==' 'strict-dynamic'
content-type: text/html; charset=utf-8
cross-origin-embedder-policy: require-corp
cross-origin-opener-policy: same-origin
cross-origin-resource-policy: same-origin
permissions-policy: camera=(), microphone=(), geolocation=()
referrer-policy: strict-origin-when-cross-origin
strict-transport-security: max-age=63072000; includeSubDomains
x-content-type-options: nosniff
x-frame-options: DENY
```

A second request got another nonce (policy shortened):

```text
content-security-policy: ... script-src 'nonce-+tZMQ1+pW8MBtfSu71btKA==' 'strict-dynamic'
```

Responses that are not HTML get `script-src 'none'`, the development server
sends no CSP, and the static files get three of the headers from the preset. See
[Security headers](packages/solid-runtime/docs/middleware.md#security-headers)
for the middleware policy and the headers of the static files.

## What you get

Each row links to the section of the package that covers it.

| You need                                                                                                                                                                   | Solid Base gives you                                                                                                                                            | From                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| [An app config](packages/solid-tooling/README.md#use-the-whole-preset)                                                                                                     | `vite.config.ts` in one call: plugins, build, SSR, lint, formatting, test projects and `vp run` tasks                                                           | `solid-tooling`                                      |
| [Security headers](packages/solid-runtime/README.md#every-response-behind-one-header-policy)                                                                               | Eight security headers on the responses of the middleware, a nonce CSP on the HTML of production builds, and three of the headers on static files               | `solid-runtime`                                      |
| [Private server errors](packages/solid-runtime/README.md#server-failures-stay-on-the-server)                                                                               | A fresh public error in production, with the original message kept on the server                                                                                | `solid-runtime`                                      |
| [Languages](packages/solid-runtime/README.md#links-redirects-and-navigation-that-keep-the-language)                                                                        | Your own locale list, validated catalogs, localized URLs, redirects, cookies and navigation                                                                     | `solid-tooling` and `solid-runtime`                  |
| [A theme](packages/solid-runtime/README.md#the-right-theme-before-hydration)                                                                                               | Light, dark or system, applied before hydration and kept in sync across tabs                                                                                    | `solid-runtime`                                      |
| [SEO](packages/solid-runtime/README.md#head-tags-and-robotstxt-from-route-metadata) and [publication](packages/solid-runtime/README.md#each-page-as-markdown-plus-llmstxt) | Metadata, JSON-LD, robots, Markdown copies of your pages, `llms.txt` and [sitemaps within budgets](packages/solid-runtime/README.md#sitemaps-with-bounded-work) | `solid-runtime`, configured through `solid-tooling`  |
| [Icons](packages/vite-plugin-solid-icons/README.md)                                                                                                                        | Iconify collections and your own SVG folders as typed Solid components, checked by the build                                                                    | `vite-plugin-solid-icons`, loaded by `solid-tooling` |
| [Fonts](packages/solid-runtime/README.md#fonts-with-matching-preloads) and [env](packages/solid-runtime/README.md#environment-values-checked-at-startup)                   | Font CSS with matching preloads, and validated environment values                                                                                               | `solid-tooling` and `solid-runtime`                  |
| [Quality rules](packages/solid-tooling/README.md#lint-rules-that-know-your-project)                                                                                        | Layer rules, backend restrictions, CSS tokens, dead code detection, commit format and a secret scan                                                             | `solid-tooling`                                      |
| [Tests](packages/solid-tooling/docs/testing.md)                                                                                                                            | Node, DOM and browser Vitest projects, and a Playwright config that checks the server log                                                                       | `solid-tooling`                                      |

## Only what you use

| Feature             | How it enters your app                                                    | If you do not need it                                               |
| ------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| SSR                 | Enabled by default, with your header policy                               | Set `ssr: false`; no Nitro or server bundle                         |
| Translations        | Add `project.inlang/settings.json`, catalogs and translation dependencies | Omit the project; no generator or translation provider in the build |
| Theme               | Import `theme/define-theme` and connect your Document and UI              | Omit theme imports; no theme modules in the build                   |
| Env validation      | Add `env.ts` and use the validated virtual modules                        | Omit the file; no preset variables become required                  |
| Fonts               | Pass `fonts` to the preset                                                | Omit it; no generated font CSS or assets                            |
| SEO and publication | Import selected runtime entries, install explicit routes and set `seo`    | Omit their imports, routes and preset options                       |

The
[installed application scenarios](docs/ADRs/0021-installed-application-scenarios.md)
check this on real bundles. A case fails when a disabled theme or translation
setup leaves its modules in the bundle, or when a client-only build loads Nitro.

A desktop renderer uses the client-only build; desktop packaging stays in your
application. The tooling still installs the tools of a feature you leave out:
they stay out of the bundle and stay in `node_modules`
([the measured cost](packages/solid-tooling/README.md#fewer-tool-versions-in-each-manifest)).

## Who it fits

- You start SolidJS 2 apps on Vite+ and want the config, lint, tests and hooks
  of the boilerplate_solidjs layout without copying them.
- You maintain several Solid apps and want to fix their base once.
- You want only the
  [lint and format presets](#add-the-packages-to-an-existing-app) in an existing
  Vite+ config.
- You want only the [icons plugin](packages/vite-plugin-solid-icons/README.md)
  in a Vite+ app with SolidJS 2.

## Who it does not fit yet

- Your app needs the full preset with another folder layout, or a server build
  for a host other than Vercel's output format
  ([requirements](#before-you-adopt-it)).
- You cannot pin exact versions. `vite-plus`, `solid-js`, `@solidjs/web` and
  `@solidjs/router` are exact peers of the packages.
- Install size matters more than fewer declarations
  ([the measured cost](packages/solid-tooling/README.md#fewer-tool-versions-in-each-manifest)).

## Questions before you adopt it

**I do not deploy to Vercel.** Use a static host. `output: 'static'` prerenders
each page to `.output/public`, for an app whose pages have fixed paths and need
no server function
([what a static output can hold](packages/solid-tooling/docs/app-config.md#static-output)),
and `ssr: false` writes a client-only `dist/`
([no-server guide](docs/tooling/no-server.md)). A server that renders on each
request runs only on Vercel's output format today.

**My project has another layout.** Start with the
[lint and format presets](#add-the-packages-to-an-existing-app). They need no
folder layout, but a few rules follow the boilerplate's conventions, such as
`project/test-filename`, which expects each test in `__tests__` next to its
module. You can turn such a rule off in `lint.overrides`. The full
`defineSolidApp` preset, the test presets, Knip and the CSS policy expect the
boilerplate layout
([known limits](packages/solid-tooling/docs/limits.md#known-limits)).

**What happens when a new Solid version ships?** The packages pin Solid, Nitro,
the router and the icons plugin to versions tested together. Wait for a package
version tested with the new release, then
[update the packages](#update-the-packages). Do not raise `solid-js` alone.

**How heavy is the install?** Heavier than the manifest suggests: 8.41% more
`node_modules` with Bun's hoisted linker and 8.69% with the isolated one, in the
measurement recorded in [ADR 0027](docs/ADRs/0027-packaged-tool-dependencies.md)
for a fresh client-only app. The installed scenarios check that none of these
tools reach the app bundles.

**How do I leave?** There is no eject command. Each runtime feature is a
separate import, so you can replace one at a time with your own code. For the
config, the starter's original
[427-line `vite.config.ts`](https://github.com/everton-dgn/boilerplate_solidjs/blob/61454937472d0faa1b4fab985fd7c5da968aa9a6/vite.config.ts)
shows what `defineSolidApp` replaces.

**Can I use only part of it?** Yes for the lint and format presets, and for the
[icons plugin](packages/vite-plugin-solid-icons/README.md) in a Vite+ app with
SolidJS 2. Of the 64 entries of the runtime, 27 read `virtual:solid-app/*`
modules that only `defineSolidApp` serves, among them `createMiddleware`, the
public errors, the language helpers and SEO. Another 34, such as the theme and
the security headers, load with Vite and the Solid plugin alone, and a test
checks that
([what each entry reads](packages/solid-runtime/docs/entry-points.md#entry-points)).

## The boilerplate app

[`apps/boilerplate`](apps/boilerplate/README.md) is a copy of
boilerplate_solidjs at `6145493` that takes its config, lint, tests and runtime
features from the packages. It is their test bench: CI runs its checks and its
E2E suite on every pull request that touches a package, so a change that breaks
a real app fails before it becomes a version. It is not a template or a UI kit.
To start an app, [copy a fixture](#start-a-new-app-from-a-fixture). Read the app
to see the features wired together:

- Five pages in Portuguese, English and Spanish, with the locale in the URL, a
  language switcher and a theme switcher.
- `robots.txt`, `sitemap.xml`, partitioned `sitemaps/`, `llms.txt` and a
  Markdown copy of each opted-in page.
- One exit for backend HTTP calls, `requestJson`, which the lint enforces.
- Outdated pages that recover after a deploy, code of the app that no package
  ships
  ([recovery guide](apps/boilerplate/docs/server-errors/recovery.md#outdated-page-after-a-deploy)).
- 320 Playwright cases in 15 areas, 165 on the E2E build and 155 on the
  production build, and a load suite of 6 cases for the publication limits.

## How it is verified

The packages are tested as installed packages: CI packs the tooling, the runtime
and the icons plugin, installs them in the [fixture apps](fixtures/apps) outside
the workspace with Bun's `hoisted` and `isolated` linkers, and builds and runs
each app. Every pull request that changes a package runs these suites
([CI coverage](docs/development.md#ci)):

| Suite                           | What runs                                 |
| ------------------------------- | ----------------------------------------- |
| Tooling package                 | 504 tests                                 |
| Runtime package                 | 1,071 tests in 109 files                  |
| Icons plugin                    | 199 tests                                 |
| Installed application scenarios | 17 applications                           |
| Application generator           | 10 generated applications                 |
| Boilerplate app                 | 187 Vitest tests and 326 Playwright cases |
| Release and CI automation       | 231 tests                                 |

A scenario fails when a disabled feature leaves its modules in the bundle, when
a client-only build loads Nitro, or when a development tool reaches an emitted
module. CI picks jobs by changed paths, so a documentation-only change does not
run every suite.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/verified-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/readme/verified-light.webp" />
  <img src="docs/assets/readme/verified-light.webp" alt="A pull request that changes a package runs 1,258 Vitest tests and 320 E2E cases, each release installs the packed tarballs, and npm gets signed provenance." width="800" />
</picture>

You can also check where a version came from. The release workflow publishes
through npm trusted publishing, with no stored npm token, and each version it
publishes carries npm provenance that names the commit and the workflow run. It
says nothing about bugs in the code, and the first version of each package was
published by hand and has none
([how to check it](docs/releasing.md#checking-the-provenance-of-a-version)).

## Documentation and roadmap

The four packages share one version number: a release of one raises the others
to the same version. Each package ships its guides in a `docs/` folder of its
own, so an installed app reads the guides of the version it has
([ADR 0040](docs/ADRs/0040-package-docs-ship-with-the-package.md)).

| Guide                                                                     | What you will find                                                    |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Tooling package](packages/solid-tooling/README.md)                       | The preset, its rules, tests and tasks, and its entry points          |
| [Tooling guides](packages/solid-tooling/docs/README.md)                   | Config, lint, tests, Knip, CSS, hooks, fonts and limits, by task      |
| [Runtime package](packages/solid-runtime/README.md)                       | Each production feature and what to import for it                     |
| [Runtime reference](packages/solid-runtime/docs/README.md)                | The API of each feature and the 64 entry points                       |
| [Icons plugin](packages/vite-plugin-solid-icons/README.md)                | Install, setup, the errors that name an icon, options and limits      |
| [Icons plugin reference](packages/vite-plugin-solid-icons/docs/README.md) | Imports, collections, what happens to your SVG files, names and types |
| [Application generator](packages/create-solid/README.md)                  | How to start an application and what each choice adds                 |
| [Boilerplate app](apps/boilerplate/README.md)                             | The test bench, what each page shows, and its guides                  |
| [Development](docs/development.md)                                        | Workspace setup, tests and CI                                         |
| [Architecture](docs/architecture.md)                                      | Package boundaries and application ownership                          |
| [Releasing](docs/releasing.md)                                            | Versions, publishing and recovery                                     |
| [ADRs](docs/ADRs/README.md)                                               | Decisions and measured tradeoffs                                      |

The [documentation index](docs/README.md) maps each task to its page. Read the
[contributing guide](CONTRIBUTING.md) before opening an issue or pull request,
and report security problems privately as [SECURITY.md](SECURITY.md) explains.

### Roadmap

The work below is planned, with no version or date set yet.

| Planned work                      | Scope                               |
| --------------------------------- | ----------------------------------- |
| Reusable CI and release workflows | Shared automation for applications  |
| `vp create` template              | New applications using the packages |

## License

[MIT](LICENSE)
