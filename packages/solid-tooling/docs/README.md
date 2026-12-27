# Tooling guides

These are the guides for [`@evertondgn/solid-tooling`](../README.md). They ship
in its npm package, so `node_modules/@evertondgn/solid-tooling/docs/` holds the
guides of the version an app installed. Start with the
[package README](../README.md), which is also its npm page: it shows the
requirements, the first lint result, the whole preset, how the package is
tested, its limits and its entry points. The guides below go into the details,
by task. For the project as a whole, see the
[quick start](https://github.com/everton-dgn/solidjs_base/blob/main/README.md#quick-start)
or the
[documentation index](https://github.com/everton-dgn/solidjs_base/blob/main/docs/README.md).

## Find the guide for your task

| I want to                                                                            | Read                                                                                                                |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Add only lint and format to an existing Vite+ app                                    | [Start with lint and format](../README.md#start-with-lint-and-format), then [Usage](typescript-and-format.md#usage) |
| See the folder layout the preset expects                                             | [Project layout the preset expects](lint.md#project-layout-the-preset-expects)                                      |
| Look up a rule of the package                                                        | [Rules of this package](lint.md#rules-of-this-package)                                                              |
| Know where `fetch`, `console` and the Node transports are allowed                    | [Backend restrictions](lint.md#backend-restrictions)                                                                |
| Turn a rule off or change the lint preset                                            | [Changing the preset](lint.md#changing-the-preset)                                                                  |
| Configure `defineSolidApp` and its optional features                                 | [Application config](app-config.md)                                                                                 |
| Add Vite plugins to the preset                                                       | [`extend`](app-config.md#extend)                                                                                    |
| Replace or add a `vp run` task                                                       | [Tasks](app-config.md#tasks)                                                                                        |
| Map an icon collection or a folder of SVG files                                      | [Icons](app-config.md#icons)                                                                                        |
| Load fonts with matching preloads                                                    | [Application fonts](fonts.md)                                                                                       |
| Turn on SEO, sitemaps, Markdown pages and `llms.txt`                                 | [Optional SEO configuration](app-config.md#optional-seo-configuration)                                              |
| Check the files the build writes for crawlers                                        | [Publication artifacts](app-config.md#publication-artifacts)                                                        |
| Validate environment values                                                          | [Optional environment validation](app-config.md#optional-environment-validation)                                    |
| Ship a client-only build to a static host, a folder, another backend or an app shell | [Applications with no server](https://github.com/everton-dgn/solidjs_base/blob/main/docs/tooling/no-server.md)      |
| Set up the node, DOM, browser and end-to-end tests                                   | [Testing](testing.md)                                                                                               |
| Find unused files, exports and dependencies                                          | [Knip](knip-and-css.md#knip)                                                                                        |
| Apply the CSS token policy                                                           | [CSS lint](knip-and-css.md#css-lint)                                                                                |
| Install and customize commitlint and the Git hooks                                   | [Commit messages and Git hooks](commits-and-hooks.md)                                                               |
| Extend a TypeScript config                                                           | [TypeScript base](typescript-and-format.md#typescript-base)                                                         |
| Check the formatter settings                                                         | [Formatter](typescript-and-format.md#formatter)                                                                     |
| Install compatible dependencies                                                      | [Requirements](limits.md#requirements)                                                                              |
| Check what the package does not cover yet                                            | [Known limits](limits.md#known-limits)                                                                              |
| Read the version policy                                                              | [Versions](limits.md#versions)                                                                                      |

## Entry points

The package exports 28 entries, counted from `exports` in its `package.json`:

| Entry                           | Content                                                                                                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `./vite`                        | `defineSolidApp(options)`, the whole `vite.config.ts` of an app, and the types `SolidAppOptions`, `ServerAppOptions`, `ClientAppOptions`, `SeoOptions`, `FontFamily` and `FontFile` |
| `./lint`                        | `lint`: the lint preset, with the plugins below registered                                                                                                                          |
| `./fmt`                         | `fmt`: the formatter config                                                                                                                                                         |
| `./tsconfig.base.json`          | Compiler options, without app paths                                                                                                                                                 |
| `./tsconfig.app.json`           | The base plus packaged type references and the boilerplate `include`                                                                                                                |
| `./app-env`                     | Type references loaded by `tsconfig.app.json`                                                                                                                                       |
| `./virtual-modules`             | Declarations of the `virtual:solid-app/*` modules, loaded by `tsconfig.app.json`                                                                                                    |
| `./icon-modules`                | Declarations of the `icon:` imports, loaded by `tsconfig.app.json`                                                                                                                  |
| `./vitest`                      | `solidTest(options)`, the `test` block of `vite.config.ts`                                                                                                                          |
| `./vitest-setup/browser`        | Setup file of the browser project, loaded by `./vitest`                                                                                                                             |
| `./playwright`                  | `definePlaywrightConfig(options)`, the Playwright config                                                                                                                            |
| `./playwright-teardown`         | Server log check, loaded by `./playwright`                                                                                                                                          |
| `./project-plugin`              | The `project` rules                                                                                                                                                                 |
| `./backend-plugin`              | The `backend` rules                                                                                                                                                                 |
| `./architecture-plugin`         | The `architecture` rule                                                                                                                                                             |
| `./solid-plugin`                | Re-export of `eslint-plugin-solid`, resolved from the package                                                                                                                       |
| `./css-filename`                | `cssFilenameError(path)`, the CSS naming check for a script outside lint, and `cssFilename`, the rule registered as `project/css-filename`                                          |
| `./css-modules-check`           | Compiled check of the class names of the CSS Modules, run by the `check-project` task                                                                                               |
| `./knip`                        | `defineKnipConfig(options)`, the Knip config                                                                                                                                        |
| `./stylelint`                   | `checkCss(root)` and `defineStylelintConfig(root)`, the CSS lint                                                                                                                    |
| `./commitlint`                  | The commitlint config                                                                                                                                                               |
| `./lefthook.yml`                | The Git hooks, extended from the app's `.lefthook.yml`                                                                                                                              |
| `./cli`                         | Command entry for packaged Knip, `tsrs`, Playwright, Lefthook and commitlint, and for `doctor`, `agents` and `update-base`                                                          |
| `./i18n-generate`               | Compiled catalog generator run by the preset's `i18n-generate` task                                                                                                                 |
| `./paraglide`                   | `defineParaglideConfig(locales)`, the Paraglide compiler profile                                                                                                                    |
| `./icons-generate`              | Compiled writer of the icon declarations, run by the `icons-generate` task                                                                                                          |
| `./publication/read-llms-index` | `readLlmsIndex(text)`, which reads a generated `llms.txt` in Node and returns its title, description and links; it throws when the title is missing                                 |
| `./package.json`                | The package manifest                                                                                                                                                                |

Your editor and `tsrs` know the test globals, the jest-dom matchers, the Solid
plugin and routing modules, every `virtual:solid-app/*` module and the `icon:`
imports with no local `.d.ts`: `tsconfig.app.json` loads `./app-env`, which
references `./virtual-modules` and `./icon-modules`. An app with its own
TypeScript config adds `@evertondgn/solid-tooling/app-env` to `types`.

The plugin entries exist because Oxlint loads plugins by specifier, from the
app; the setup and teardown entries are loaded by the test presets.
