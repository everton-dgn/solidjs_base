# Testing

[Tooling reference](README.md)

`solidTest` returns the `test` block of `vite.config.ts`, with three Vitest
projects:

| Project   | Files                            | Environment                                      |
| --------- | -------------------------------- | ------------------------------------------------ |
| `node`    | `src/**/*.node.test.{ts,tsx}`    | Node, with stand-ins for the build-only modules  |
| `dom`     | `src/**/*.dom.test.{ts,tsx}`     | happy-dom, at the URL of `domUrl`                |
| `browser` | `src/**/*.browser.test.{ts,tsx}` | Chromium through Playwright, with the CSS loaded |

`defineSolidApp` from `./vite` already calls `solidTest`. An application that
builds its own Vite config calls it directly:

```ts
// vite.config.ts
import { solidTest } from '@evertondgn/solid-tooling/vitest'
import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  test: solidTest({
    root: import.meta.dirname,
    plugins: () => [solid({ serverFunctions: true })]
  })
})
```

`plugins` is a function that returns the Vite plugins the `dom` and `browser`
projects need to compile components: Solid, routes, icons and i18n. The preset
calls it once per project, because each project starts its own Vite server and a
plugin instance keeps the state of one server. The preset also sets the coverage
thresholds, the reporters and the workers on CI, passes `BASE_URL_TEST`, `HOST`
and `PORT` to the tests when they are set, and resets the Paraglide locale
before each browser test.

| Option           | Default                                                                | Use                                                              |
| ---------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `domUrl`         | `http://localhost/`, or `http://localhost/<baseLocale>` with Paraglide | URL where the `dom` project starts                               |
| `locale`         | `en-US`                                                                | Locale of the browser in the `browser` project                   |
| `sourcePackages` | `['@evertondgn/solid-runtime']`                                        | Packages that ship TypeScript source under the `solid` condition |

Through `defineSolidApp`, the same options go in `test`:

```ts
// vite.config.ts
import { defineSolidApp } from '@evertondgn/solid-tooling/vite'

export default defineSolidApp({
  root: import.meta.dirname,
  ssr: false,
  test: { locale: 'pt-BR' }
})
```

The `dom` project starts on a page the application serves. Without
`project.inlang/settings.json`, that is the root. With it, the preset reads
`baseLocale` from that file and starts at `/<baseLocale>`, whatever the locales
of the application are. That default assumes `urlPatterns` that prefix every
locale, the base one included: an application that serves a locale without a
prefix sets `domUrl`. When the file cannot be read or has no `baseLocale`, the
config fails with the name of the file, unless `domUrl` is set.

The `node` project does not load the Solid and routing plugins, so a plugin of
the preset serves `server-only`, `virtual:file-routes` and
`virtual:solid-server-function-handler`. Knip does not know `server-only`, a
virtual module of `@solidjs/vite-plugin`: pass it in the `ignoreDependencies` of
[`defineKnipConfig`](knip-and-css.md#knip).

A package that ships TypeScript source under the `solid` export condition, such
as `@evertondgn/solid-runtime`, only resolves where that condition is set. The
Solid plugin sets it; the `node` project does not load the plugin, and the
condition cannot go to the whole project, because the router would then resolve
to its `.jsx` source. A plugin of the preset applies the condition only to the
packages in `sourcePackages`, which is `['@evertondgn/solid-runtime']` by
default. A listed package that is not installed changes nothing. The plugin
takes only an entry that points `solid` straight to a file, such as
`{ "solid": "./src/index.ts" }`; an entry that nests other conditions under
`solid` is resolved by Vite, without the condition.

Vite also applies the `customConditions` of the tsconfig, `["solid"]` in the
preset's `tsconfig.app.json`, to the files that the tsconfig includes. The
`node` project cannot run what a package publishes under that condition, such as
the `.jsx` source of the router. So an import that gets a file published under
`solid` is resolved again without the tsconfig, with the conditions of the
project, as Vite did before 8.4. The new file is taken when it is in the same
package, so an alias of the tsconfig `paths` into another package stays as Vite
resolves it, and so does a subpath that gives its file under another condition
of your `customConditions`. Only the `solid` condition is handled: a package
that publishes JSX under another condition, such as `import`, reaches the `node`
project as written.

A matcher that the application adds with `expect.extend` declares its type in
`src/@types/solid.d.ts`, where the preset accepts `interface`. `R` is the type
that a matcher returns, and `T` the type of the value that it receives:

```ts
// src/@types/solid.d.ts
import 'vite-plus/test'

declare module 'vite-plus/test' {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown
  > {
    toBeEven: () => R
  }
}
```

`definePlaywrightConfig` builds the Playwright config from the application root:

```ts
// playwright.config.ts
import { definePlaywrightConfig } from '@evertondgn/solid-tooling/playwright'

export default definePlaywrightConfig({ root: import.meta.dirname })
```

It reads `BASE_URL_TEST` from `.env.test`, which must have a port other than 0
and the default one of its protocol, builds the application (`e2e` mode for the
fixture routes, `production` with `TEST_PRODUCTION_ROUTES=true`), starts the
preview, and checks the server log for private markers when the suite ends.
`TEST_PREBUILT=true` reuses an existing production build. `root` is the only
required option; the boilerplate app's
[`playwright.config.ts`](https://github.com/everton-dgn/solidjs_base/blob/main/apps/boilerplate/playwright.config.ts)
adds a fixture server and its serial suites.

| Option           | Default           | Use                                                                    |
| ---------------- | ----------------- | ---------------------------------------------------------------------- |
| `testDir`        | `src/tests/pages` | Folder of the `*.e2e.test.ts` files                                    |
| `fixtureServers` | none              | Extra servers for the fixture routes, as `{ command, url }`            |
| `suites`         | none              | Globs of serial suites: `serverLogs`, `markdown` and `publicationLoad` |
| `locale`         | `en-US`           | Locale of the browser                                                  |

Each serial suite gets its own project: `markdown` runs with one worker,
`serverLogs` runs last as the teardown of the others, and `publicationLoad` runs
alone, against two servers, with `TEST_PUBLICATION_LOAD=true`, which needs the
fixture routes of the `e2e` mode and a `publicationLoad` suite.
