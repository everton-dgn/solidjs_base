# Development

## Setup

Install the global [Vite+](https://viteplus.dev/guide/) CLI (`vp`). The root
`package.json` sets the Bun version (`packageManager`) and the Node version
(`devEngines`), and `vp` uses them.

```bash
vp install
vp run build
vp exec -F @evertondgn/vite-plugin-solid-icons playwright install chromium
```

`vp run build` compiles `@evertondgn/solid-tooling` and
`@evertondgn/vite-plugin-solid-icons`, which the tooling loads, to `dist/`. The
application in `apps/boilerplate` imports the packages from there, so build them
before running anything in the application.

The builds are cached tasks: when no input changed, `vp run build` restores
`dist/` and the template of the generator from `node_modules/.vite/task-cache`,
also after those folders are deleted. `vp run --no-cache build` builds again.
The jobs of the CI and of the release start without this cache, so they always
build.

A task without cache runs before each build and empties the folders that the
build fills, because a restore keeps the other files that it finds there. In the
generator, this task also lists the files of the application that Git has, where
the template comes from, with the type and the mode of each one on disk. The
build takes that list as an input, so it runs again when a file enters or leaves
Git, becomes a symbolic link, or changes its executable bit. The three builds
also take `bun.lock` as an input. They do not notice a link of `node_modules`
changed by hand: use `--no-cache` in that case.

The last command downloads the Chromium of the Playwright version the packages
pin. `vp run validate` needs it: the browser tests of the runtime and of the
icons plugin and the [client-only scenario](#client-only-build-in-a-browser)
open it, while the CI uses the Chrome of the runner. The filter runs the
Playwright of the icons plugin, because the root has no `playwright` binary:
there, `vp exec playwright` fails, or runs a global installation that can
download another Chromium build.

## Workspace

The root `package.json` lists two workspace folders:

- `packages/*`: the private application generator and the published packages
  `@evertondgn/solid-tooling`, `@evertondgn/solid-runtime` and
  `@evertondgn/vite-plugin-solid-icons`, which the tooling depends on.
- `apps/*`: applications that use the packages through the workspace. They are
  never published.

`fixtures/consumer` and `fixtures/apps/` are outside the workspace on purpose.
The tarball test copies the consumer to a temporary folder and installs the
packed package there, the way an application installs it from npm, with the
packed icons plugin in place of the version that the tooling pins. The
[installed application scenarios](#installed-application-scenarios) do the same
with the minimal applications of `fixtures/apps/`.

The tooling package owns its build, test, type-check and hook dependencies.
Applications declare only their own imports and the Vite+ installation. The
runtime owns the routing helpers it imports and exports `StartMiddleware` from
`./middleware/types`, without depending on the Solid plugin. The copy keeps
routing and Playwright Test because its own code imports them; it neither
declares nor imports Nitro, which comes with the tooling. See
[requirements](../packages/solid-tooling/docs/limits.md#requirements) and
[ADR 0027](ADRs/0027-packaged-tool-dependencies.md).

Bun's default trust list runs Lefthook's postinstall even as a transitive
dependency. Root and fixture manifests set `trustedDependencies: []`; installing
dependencies does not install hooks. Consumers opt in with the packaged
`lefthook install` command after creating their hook config. The copy continues
to have no repository hooks.

Bun reads `catalog`, `overrides` and `patchedDependencies` only from the root
`package.json`. The versions and patches that `apps/boilerplate` needs are kept
there, and the patch files stay in `apps/boilerplate/patches/`. A patch key
names the version it applies to, and
`apps/boilerplate/tooling/__tests__/patched-dependencies.test.ts` fails when
`bun.lock` does not resolve that version, so upgrading a patched package either
moves its patch or removes it.

Update Vite+ with `vp migrate` at the root. It aligns `vite-plus`, the `vite`
alias and `vitest` in the catalog. The rest goes by hand:

- the `tsrs` entry of the catalog, set to the `dependencies.tsrs` of the new
  `vite-plus`: `vp migrate` does not touch it, and the tarball scenarios fail
  when it diverges ([ADR 0039](ADRs/0039-tsrs-type-checker.md));
- the exact `vite-plus` peers of the tooling and of the icons plugin;
- `vite-plus`, the `vite` alias and the `vitest` override of the four fixtures,
  outside the workspace.

Then review the rest of its diff. The `.gitignore` with `.vitest/` that it
writes in the tooling and in the runtime stays: Vitest 5 writes its reports and
test attachments to that folder. In the updates to Vite+ 1.7.0, 1.11.1 and
1.12.0, `vp migrate` also proposed changes that the workspace did not take,
because the build, the tests, the tarball scenarios and the validation of the
copy passed without them:

- `vite` and `vitest` in the `devDependencies` of the tooling, and `vitest` in
  those of the copy, which already declares `vite`;
- in 1.7.0 only, `deps.resolveDepSubpath: true` in the `pack` blocks of the
  tooling and of the icons plugin, which keeps the subpath resolution of the
  tsdown versions before 0.23, while the packages are built and tested with the
  current default.

A later version can need one of them: take it when a check fails without it.

The type check of the icons tarball test is the only one in the workspace that
reads the declaration files of Solid with `skipLibCheck` off. Its temporary
application links the `@solidjs` folder of the workspace, so it reads the
published types of `solid-js` and `@solidjs/web` and fails on an error inside
them, such as a name that the types of `@solidjs/web` import and the types of
`solid-js` leave out. The tsconfig of the tooling preset sets `skipLibCheck`, so
an application on the preset does not see those errors; one without it does.
After following the
[Solid upgrade steps](../apps/boilerplate/docs/server-errors/solid-upgrades.md#upgrading-solid),
run `vp run test:tarball` at the monorepo root to check the published types.

## Package commands

Run them from the root. Package commands select `./packages/*`. The release
verification job runs `vp run validate`, including installed tooling fixtures.
The full boilerplate application suites remain separate.

| Command                                                 | What it does                                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `vp run build`                                          | Compile the packages to `dist/`                                                                        |
| `vp run check`                                          | Check format, lint and types at the root, then lint the runtime package in its folder                  |
| `vp run dead-code`                                      | Find unused files, exports and dependencies of the runtime and icons packages with Knip                |
| `vp run test`                                           | Run the rule tests with `node:test`, the runtime and icons plugin tests and `vp run test:release`      |
| `vp run test:release`                                   | Run the tests of the release commands in `tooling/release/` with `node:test`                           |
| `vp run test:tarball`                                   | Check installed tarballs and compare generated profiles with the tracked app                           |
| `vp run test:scenarios`                                 | Exercise installed fixtures with both Bun linkers and run generated app scenarios                      |
| `node packages/create-solid/tooling/scenario.ts [name]` | Install and test one generated scenario or all when the name is omitted                                |
| `vp run test:consistency`                               | Check workspace consistency                                                                            |
| `vp run test:ci`                                        | Test job selection, results and workflow contracts                                                     |
| `vp run validate`                                       | Validate published packages, workspace consistency and installed tooling fixtures                      |
| `vp run validate:generator`                             | Build the other packages, check the workspace, build the generator, test profiles and packed templates |

`vp run test:tarball` and `vp run validate:generator` run the questionnaire
harness of the generator, which needs Python 3, bash, tmux, `ps` and `pgrep`.
The harness runs four tests at a time, each in its own process, and prints the
output of the ones that fail. A test that does not find bash, tmux, `ps` or
`pgrep` fails with a message that names the missing tool. On macOS a run may
leave crash reports in `~/Library/Logs/DiagnosticReports` for the processes that
`test_step_quit_key` ends with SIGQUIT (`node`, the `bash` behind the `sh` of
the fake installer, and its `sleep`): macOS keeps at most 25 reports for each
name. On Linux each process that the Ctrl+\ cases end with SIGQUIT may leave a
core dump where the `core_pattern` of the system sends it; in the CI, bash
reported the launcher of the terminal-close test as `Quit (core dumped)`.

`vp run test:scenarios` and `node packages/create-solid/tooling/scenario.ts` run
`test:browser:install` in each generated static and client application, which
downloads the browser of Playwright: Chrome for Testing, Chrome Headless Shell
and FFmpeg, as the CI log of the scenarios shows. Outside CI they go to the
Playwright cache of the user (`~/Library/Caches/ms-playwright` on macOS,
`~/.cache/ms-playwright` on Linux), about 615 MB on macOS, and stay there after
the run.

The rule tests that go through the Oxlint CLI load the plugins from `dist/`, so
`vp run test` builds the package first. The runtime tests run in the Vitest of
`packages/solid-runtime` (`vp test run --coverage` in that folder), with the
stand-ins and the coverage thresholds that `solidTest` gives to an application.
The runtime package has no build, so the filtered `build` skips it, and the
tooling package has no `check` or `dead-code` script, so those skip it.

The root `vite.config.ts` lints the tooling sources with the same preset,
loading the plugins from `src/` instead of `dist/`, so a change to a rule is
checked on the next run without a build. The tooling sources get the overrides
the preset writes for an application's `tooling/` folder.

The runtime package runs its own checks
([ADR 0020](ADRs/0020-runtime-package-checks-in-its-own-folder.md)). Its `check`
script runs `vp lint` in `packages/solid-runtime`, whose `vite.config.ts` loads
the same preset from the sources. From that folder its `src/` is the `src/` of
an application, so the backend policy, the test exceptions, the architecture
rule and the other rules that read paths apply as they do in an application, and
the type check reads `packages/solid-runtime/tsconfig.json`. The root lint
ignores the package, so each file is linted once. The script is not `vp check`,
which in a workspace package uses the `lint` and `fmt` blocks of the root. The
formatter stays at the root, which covers the package. The `dead-code` script
runs Knip in the default and `--strict` modes; Knip reads the entries from the
`exports` of the package. The tarball test packs the package, extracts it to the
`node_modules` of a temporary folder and checks that the header constants load
in Node, that every target of `exports` is in the tarball and that no
`__tests__` folder is published.

In `packages/solid-runtime/src`, an import from one top folder into another uses
the `#solid-runtime/*` alias, and the imports from or into `@types/` and
`tests/` keep a relative path.

## The boilerplate app

`apps/boilerplate` is a copy of boilerplate_solidjs, taken at commit `6145493`.
It uses `@evertondgn/solid-tooling` from the workspace in place of its own lint
rules, formatter settings and TypeScript base, and runs the full suites of the
original. A change to a package that breaks the application fails here, before
it becomes a version. [ADR 0009](ADRs/0009-boilerplate-app-in-the-monorepo.md)
explains why the copy exists.

The tracked app includes E2E fixture routes and examples for SSR, hydration, CSP
and Markdown negotiation. Its UI components stay in the app. For a minimal
starting point, choose an
[installed fixture](../README.md#start-a-new-app-from-a-fixture). For an
individual feature, the
[application guide](../apps/boilerplate/README.md#what-each-page-and-feature-shows)
links its binding and tests.

Run its commands from `apps/boilerplate`:

| Command                      | What it does                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `vp run check:ci`            | Format check, lint with type checking, and the CSS lint                         |
| `vp run typecheck:node`      | Type check `vite.config.ts` and `tooling/`                                      |
| `vp run dead-code`           | Find unused files, exports and dependencies with Knip                           |
| `vp run test:ci`             | Vitest with coverage: node, dom and browser projects                            |
| `vp run test:tooling`        | Tests of application CSS Module class names and patched dependency registration |
| `vp run build`               | Build the application                                                           |
| `vp run test:e2e`            | Playwright end-to-end tests                                                     |
| `vp run test:e2e:production` | Production routes and server-log teardown                                       |

Every command loads the application's `vite.config.ts`, which imports the
compiled presets from `dist/` and the security header constants from
`@evertondgn/solid-runtime`. Run `vp run build` at the root first, and again
after changing a package. Once `dist/` exists, `check:ci`, `typecheck:node` and
`dead-code` rebuild the tooling and the icons plugin before they run.

In a Vite+ monorepo, `vp check` always uses the `lint` and `fmt` blocks of the
root `vite.config.ts`. The root config ignores `apps/`, and the application runs
`vp fmt --check` and `vp lint`, which read the config of the folder they run in.
To format a file of the application, its Markdown included, run `vp fmt <file>`
from `apps/boilerplate`. From the root, that command exits with "Expected at
least one target file", and `vp fmt --check` with no file leaves the application
out, so a format problem there shows up only in the Boilerplate app job of CI.

### What changed from the original

- `env.ts` spreads `serverEnv` from `@evertondgn/solid-runtime/env` for the
  optional preset variables. The SEO option validates `VITE_SITE_URL`;
  `SITE.url` reads the runtime origin entry. The copy retains Valibot for its
  remaining imports and `ImportMetaEnv` for `PUBLICATION_BUILD_ID`. The runtime
  supplies the schema and its Valibot dependency; the tooling stays in
  `devDependencies`. No dependency version changes.
- Left out: the rules that moved to the package, the release automation
  (`tooling/release/`), the CI reuse proof (`tooling/ciReuse/`), `.github/`, Git
  hooks, commitlint and the project changelog.
- `vite.config.ts`, `tsconfig.json` and `tooling/css/check.ts` import from the
  package. The lint fixture helper lives in the package with its consumers.
- The Vitest projects, the Playwright config (`playwright.config.ts`, in place
  of `tooling/playwright.ts`), the browser test setup, the test stand-ins of
  `tooling/testing/` and the server log teardown come from the package, with
  their tests. `tsconfig.json` extends `tsconfig.app.json` and keeps only the
  `paths`.
- `vite.config.ts` calls `defineSolidApp` from `./vite`: the plugins, the
  headers of the static files, the build, CSS, server and preview blocks and the
  `vp run` tasks come from the package. Independent `seo` options enable
  publication headers and the compiled artifact pipeline, with one build id. The
  `workspace` option points `bun.lock`, `bunfig.toml` and the package build to
  the monorepo root; a copy outside the workspace leaves it out.
- `tooling/knip.ts` and `tooling/css/check.ts` call `defineKnipConfig` and
  `checkCss` from the package and pass only what is the application's own: the
  public API entries, the fixture middleware and the ignores below. The
  Stylelint config, the CSS policy tests and the `stylelint` and
  `stylelint-use-nesting` dependencies moved to the package, and the CSS lint
  messages are in English.
- `tooling/i18n/` and its 36 tests moved to `packages/solid-tooling/src/i18n/`.
  The preset enables the packaged plugin from `project.inlang/settings.json` and
  runs its compiled generator. Catalogs and compiler settings remain in the
  copy; `@inlang/sdk` leaves its manifest, while `valibot` remains used by
  `src/`.

- `tooling/knip.ts` lists `server-only` in `ignoreDependencies`: the original
  resolved it through a test alias to `tooling/testing/server-only.ts`.
- It also ignores `@inlang/plugin-message-format`, which Inlang loads by the
  node_modules path in settings.json, outside Knip's import graph.
- `tooling/__tests__/patched-dependencies.test.ts` reads the root `package.json`
  and `bun.lock`.
- `package.json` declares the `engines` and `devEngines` of the root, in place
  of the Node line of the original. Nitro writes the runtime of the Vercel
  function from `engines.node`; without it, the function runs on Bun.
- `patches/` has no `@solidjs/web` patch: the installed `@solidjs/web` covers
  both cases of the original's patch
  ([SSR integrity](../apps/boilerplate/docs/server-errors/ssr-integrity.md#ssr-integrity-for-markdown)).
- The middleware steps `securityHeaders` (with its constants),
  `restrictPageMethods`, `requestClassification`, `negotiatePageFormat` and
  `isHtmlResponse`, and the `Middleware` and `Next` types, moved to
  `@evertondgn/solid-runtime` with their tests, and `apiRoutes` from the package
  replaces the `createAPIHandler(routes)` call of `src/middleware/index.ts`. The
  locale, Markdown and failure steps now use runtime factories, while the
  application keeps bindings in `src/middleware/`
  ([ADR 0018](ADRs/0018-runtime-package-middleware.md)).
- `src/middleware/securityHeaders/constants.ts` holds the header values and the
  CSP directives of the copy, spread from the package defaults, and
  `src/middleware/securityHeaders/index.ts` holds the only
  `createSecurityHeaders` call. The chain, the failure containment, the locale
  step, the uncached Markdown responses and `vite.config.ts` read from that
  folder; `requestNonce` comes from the package
  ([ADR 0019](ADRs/0019-runtime-security-headers-options.md)).
- `src/constants/http.ts` lost `HTTP_METHOD_NOT_ALLOWED`, used only by
  `restrictPageMethods`, and `tooling/knip.ts` lost the ignore of the moved
  `securityHeaders` test. The `workspace` option of `vite.config.ts` lists
  `packages/solid-runtime/src/**` and the package manifest, whose `exports`
  resolve each import, as inputs of the cached tasks. Without them, only the
  lint noticed a change in the package, through the automatic tracking; the Node
  type check replayed its cached result after a change in the header types that
  `vite.config.ts` reads.
- `tooling/knip.ts` excludes the `catalogReferences` check: Knip runs in the
  application folder and does not see the root catalog. `bun install` already
  fails on a catalog entry that does not exist.
- `docs/` and `AGENTS.md` point the rule paths to `packages/solid-tooling/src/`
  and the moved middleware files to `packages/solid-runtime/src/`, and are in
  English ([ADR 0014](ADRs/0014-boilerplate-copy-docs-in-english.md)). Their
  sections about releases, CI, Git hooks and the Vercel deploy describe the
  original repository.

- `src/i18n/urls`, `src/i18n/buildLocaleAlternates` and
  `src/middleware/helpers/appendVary` moved with their tests to the runtime.
  Consumers use package specifiers. Request locale handling, persistence and
  localized redirects also moved with their tests in ADR 0023. ADR 0026 moves
  navigation, its guards and all 10 navigation cases into the runtime, including
  real-browser history tests. `localeTag` canonicalizes tags with optional
  application overrides; the copy keeps `LOCALE_TAG_OVERRIDES`, LocalizedLink
  and messages. The unused redirect constant and the old Knip entry were removed
  with their consumers.

### Updating the copy

The copy does not follow boilerplate_solidjs on its own. To bring it up to date,
take the new commit of the original, apply it over `apps/boilerplate` and keep
the changes listed above. The guides of the original are in Portuguese:
translate the parts the new commit changes, and keep the headings in step with
the links that point to them. Then run the commands of the table and record the
new commit in this guide, in `apps/boilerplate/README.md`, in
`apps/boilerplate/AGENTS.md` and in the links of the guides that point to files
of the original at the copied commit.

## README figures

The root, application and package READMEs share the themed `.webp` files in
`docs/assets/readme/`. Their source is `figures.html`, with twenty-eight
figures. Twenty-six are drawn in HTML and CSS from repository code, measured
counts and command output, next to an illustration from `illustrations/`;
`app-home` and `app-locales` frame real captures of the boilerplate app. An
illustration carries no text, number or logo, so it stays valid when a count
changes: all the text of a figure is in `figures.html`. The lint message in
`layers` and the Knip report in `dead-code` are real output, taken from a
temporary copy of the app with the violation added, so the repository keeps no
violation. Open it with `?figure=<id>&theme=<dark|light>` to see one section, or
without parameters to see them all. The figures reuse the existing color tokens,
sans-serif type and SolidJS symbol.

Package READMEs load the figures from `raw.githubusercontent.com` on `main`.
Three consequences follow:

- A renamed or removed figure breaks the npm page of the last published version.
- A regenerated figure changes under the README already on npm. Its numbers can
  disagree with that README's text until the next version publishes the matching
  text.
- A figure that exists only on a branch is missing from npm. Publish a package
  version only after every figure its README references is on `main`.

Export each section in a separate headless browser context with an 800 px
viewport, device scale factor 2 and a transparent screenshot background. Convert
the PNG to WebP with alpha preserved. Never resize a visible browser window. The
fonts load from Google Fonts, so export needs network access. Wait for
`document.fonts.ready` and verify Geist and Geist Mono loaded before capturing.

For both themes, inspect every visible text node with `getComputedStyle` and
require at least 14 px at the 800 px CSS width. Check text bounds for clipping,
inspect the exported images, and record their dimensions and alpha channel. The
output width is 1600 pixels; the README displays it at 800.

### Captures of the running app

The capture figures load screenshots from `docs/assets/readme/captures/`, named
`<figure>[-<part>]-<theme>.webp`. They are versioned next to `figures.html` so
the file opens complete. Take them from the running copy, never from a drawing:

1. Run `vp run build` at the root, then `vp run build` in `apps/boilerplate`, so
   `.vercel/output` holds the production build of the app.
2. Start the build with
   `HOST=127.0.0.1 PORT=<free port> NODE_ENV=production vp run start --strictPort`.
   Record the PID of the listener and stop it, and only it, after capturing.
3. Capture in headless Chromium, in a process of its own, with device scale
   factor 2 and the theme set by the `app-theme` cookie. Check the class and
   `lang` of `<html>` before each capture.
4. Capture at the CSS width the figure shows: 750 px for `app-home` and
   `app-locales`. The figure shows them at 1:1, so the app text keeps its own
   size. Grow each clip until every text it touches is whole. Check every text
   node that touches a clip with `document.elementFromPoint`: none may be cut by
   the edge or covered by another element.
5. Save lossless WebP. Set the `width` and `height` of each `<img>` to the clip
   size in CSS pixels. The figure export fails when a capture does not load or
   is not shown at 1:1 in both directions.

The 14 px rule covers the text drawn in `figures.html`. Inside a capture, record
the smallest text of the app instead: 12 px in `app-home` and `app-locales`, the
uppercase badge and footer line of the home page. Recapture when the pages or
the theme change.

Every numeric claim in a figure also appears in the README text. Recount current
configuration lines, direct manifest declarations, runtime entries, test cases
and E2E areas before export. Keep authored fixture dependencies separate from
packages injected by the installed test harness. Preserve the historical
baseline and identify whether a test count was executed or only enumerated.
Update the image, alt text and README together whenever those numbers change.

## CI

Every pull request runs Changes, Consistency and CI required. Consistency checks
the workspace pins, the no-server guide and the workflow contracts. Generator
runs its tests and parity checks. Ten Generated app jobs each install and build
one generated project. The app jobs first build the tooling and icons. The
Boilerplate app E2E job runs the cases of the E2E build, then those of the
production build, then the publication load suite, alone.

| Changed files                                                                     | Additional jobs                                 |
| --------------------------------------------------------------------------------- | ----------------------------------------------- |
| Root Markdown, docs/, GitHub Markdown or published package READMEs and changelogs | Docs                                            |
| Generator files except its manifest                                               | Docs, Generator, Generated app                  |
| Boilerplate sources                                                               | Both boilerplate jobs, Generator, Generated app |
| Boilerplate Markdown                                                              | Same as boilerplate sources, plus Docs          |
| Boilerplate patches or manifest                                                   | Same as boilerplate sources, plus Packages      |
| Published package guides and skills                                               | Docs, Packages, Generator, Generated app        |
| Package code, generator manifest, root config or lockfile                         | All                                             |

Changes combines both paths of a rename and enables Docs for removals. Release
pull requests, manual runs, the daily schedule, forced pushes and pull requests
with at least 3,000 files run all suites. A checked merge tree reuses its pull
request results ([ADR 0017](ADRs/0017-main-reuses-the-pull-request-run.md)).
Pushes also check the merge commit body. CI required compares the direct
dependencies and individual job results for its run attempt. In the `CI`
workflow only, re-run all jobs when a partial rerun lacks an expected result.

The daily schedule and manual runs also start Audit, which fails when a version
in `bun.lock` has a known vulnerability. Dependabot alerts see only the versions
of the `package.json` files, because the dependency graph of GitHub
[does not support `bun.lock`](https://docs.github.com/en/code-security/reference/supply-chain-security/dependency-graph-supported-package-ecosystems).
Pull requests and releases skip Audit: an advisory published today would stop a
change that touches no dependency. To handle a failure, run `bun audit`, which
also prints the ignored advisories, and `bun audit fix`, which upgrades within
the declared ranges. When no version fits, add `--ignore` with the advisory to
the job and a comment that says why this repository is not affected and when to
remove it.

Add each new job to the `required.needs` list in `ci.yml` and the expected job
map in the classifier.

### Measuring the first push

Open the CI run for the pull request and record each job's start and finish, the
slowest installed scenario, and the elapsed time until CI required. Record queue
time separately. Compare Changes, CI required and Merge commit body with their
five-minute limits, Docs with ten minutes, Packages, Consistency and each
scenario with fifteen, each boilerplate job with twenty and Generator with
twenty-five. On the first release, also time Verify and every installed scenario
against fifteen minutes and Publish against thirty, including its ten-minute
registry wait. Break down the slowest job by installation, build and tests. If
Packages exceeds its limit, split installed tooling fixtures by profile with an
assertion on the case count. If a generator or app job runs over, isolate its
slow step and split independent suites while preserving the required-job
inventory. Investigate queue time separately from runner limits.

Record the run URL and measurements in the first push's pull request. Use
`gh run view <run-id> --json jobs` for start and completion times. Flag jobs
above 60% of their timeout. The historical hosted Packages job took 4 min 5 s (3
min 50 s for validate). Compare the full critical path with the local baseline
of 737 s and target of about 292 s, and the slowest generator leg with the local
155 to 175 s range. Aim for Packages near the historical hosted duration. For
docs alone, compare the former 180 s locally with Docs and Consistency. For
generator-only changes, compare 737 s plus the app jobs with the slowest
generator leg. For app-only changes, compare 737 s with the slower of the app
jobs and the generator legs. Record the setup-vp restore key from
`Cache restored from key:` or the cache miss for a cold run. `Cache mode: write`
identifies the writer.

After the full run passes, re-run one scenario with
`gh run rerun <run-id> --job <job-id>`. Check that CI required passes on attempt
2 and inspect
`gh api --paginate repos/{owner}/{repo}/actions/runs/<run-id>/attempts/2/jobs`
for the successful jobs from attempt 1 that were not re-run. Record both
observations in the same pull request. If inherited jobs are missing, keep the
gate closed and use the workflow-specific recovery instructions.

The browser and end-to-end tests use the Chrome installed on the GitHub runner,
as in the original repository.

CodeRabbit reviews at most 100 files per pull request. `.coderabbit.yaml` leaves
out the files of `apps/boilerplate` copied unchanged from the original, so an
update of the copy stays under that limit. Codex has no such filter: it reviews
every file when a pull request is opened or marked ready for review, or when
someone comments `@codex review`.

`.github/workflows/release.yml` versions and publishes the packages, and
`.github/workflows/release-lockfile.yml` writes the workspace versions in the
`bun.lock` of the release pull request. See [Releasing](releasing.md).

## Installed application scenarios

Run `vp run build && vp run test:scenarios` from the root. Published package
validation includes the tooling fixture matrix. It copies `fixtures/apps/`
outside the workspace and installs freshly packed tooling and runtime packages
with Bun's hoisted and isolated linkers. The packed tooling pins the version of
the icons plugin of this tree, which npm may not have yet or may hold with other
code, so an `overrides` entry installs the packed icons plugin in its place.
Every case runs node and dom tests, the `icons-generate` task, lint, TypeScript,
build and output checks. SSR cases also request the local preview.

Each fixture maps a folder of SVG files with the `icons` option, and the
client-only one also installs an Iconify collection. A type probe imports an
icon by its path, by its name and as text, checks that none of them is `any` and
then compares their types. The check comes first because a type that a
declaration file cannot resolve turns into `any` with no error, under
`skipLibCheck`, and the comparison alone passes on it. A DOM test of the
client-only fixture checks `aria-hidden` on both kinds of collection.

The fixtures list 8, 7 and 9 direct dependencies including the injected packages
(client-only, SSR plain and SSR i18n). The package supplies the development
tools. The fixtures list their own pinned dependencies, and the test
`the applications pin the versions of the workspace` fails when a version, an
override or the engines differ from the workspace. It also fails when the
`engines` or `devEngines` of `apps/boilerplate` differ from the root, since
Nitro picks the runtime of the Vercel function from `engines.node`. The test
after it fails when a package of `packages/` does not declare `>=` and the
`devEngines` Node version of the root in `engines.node`. Install Playwright
Chromium before running the matrix locally: the client-only isolated case opens
the build in that browser, or in the runner's Chrome on CI. The suite downloads
no browser, and its browser checks use local HTTP and files; only dependency
installation uses the network. Paraglide uses a local project without remote
modules.

To select a case, use Node's `--test-name-pattern` with
`packages/solid-tooling/src/tarball/__tests__/tarball.scenarios.test.ts`. For
example:

```bash
node --test --test-timeout=180000 --test-name-pattern='ssr-i18n / isolated' packages/solid-tooling/src/tarball/__tests__/tarball.scenarios.test.ts
```

The build audit rejects packaged development tools in every emitted module
inventory, while allowing the Nitro and routing entries used by the server at
runtime. There is no exception for tooling modules. SSR plain requires
`solid-runtime/src/env/index.js` in a server graph; the client audit rejects
that fragment and Valibot. Select `client-only / isolated$` with
`SCENARIO_MUTATION=missing-dependency` to remove
`@evertondgn/vite-plugin-solid-icons` from the packed tooling manifest before
installation; the scenario must fail when the test preset loads its plugins, the
first step after the installation. `SCENARIO_MUTATION=tool-bundle` imports the
real packaged formatter from the temporary application and must fail at the
bundle audit. Both probes leave the workspace manifest unchanged.

The optional `SCENARIO_MUTATION` values `nitro`, `headers` and `dom` inject
regressions only into temporary copies. Select `client-only / isolated` for
Nitro and `ssr-plain / isolated` for the other two; each command must fail. See
[ADR 0021](ADRs/0021-installed-application-scenarios.md) for coverage and cost.

The locale seam adds an `ssr-plain / isolated-language` case with
`language: 'de'`, checked in node and dom. SSR fixtures render a runtime locale
link: unprefixed without translations and prefixed with /fr with them. The
client-only fixture uses `createLocalizedNavigate` and `localeTag` while its
bundle audit keeps rejecting translation modules. It tests unprefixed DOM
navigation, query, hash, state, history and the single-language `setLocale`
no-op. Its additional `isolated-language` case sets `language: 'zh-Hant-TW'`.
The matrix has 17 installed application cases: 3 client-only, 11 SSR plain and 3
SSR i18n. Two run at a time, each in its own folder and with its own port. The
`isolated-static` cases of the two SSR fixtures build with `output: 'static'`,
serve `.output/public` as a static host does, and compare the inline scripts of
each page with `csp-hashes.json`. The runner also registers five fast checks.
The version checks and the example of the no-server guide run in
`vp run test:consistency`. The alignment check resolves and compares every
runtime production dependency against the workspace catalog and
application/tooling pins.

The locale negative probes use `SCENARIO_MUTATION=locale-provider` or
`locale-node` with `ssr-plain / isolated$`, and `locale-prefix` with
`ssr-i18n / isolated$`. The provider probe needs the generated runtime of the
boilerplate copy (run `vp run i18n:generate` there first). It adds that provider
only in the temporary application's build, after the tests, so the unchanged
bundle audit must reject it. The node probe removes the locale stand-in from the
installed tooling in that temporary application. Each probe must fail at its
intended assertion; temporary copies are removed in finally.

The runtime request locale tests compile their own de/fr/ja translation project
before Vitest. The copied application's request localization and redirect tests
now live in that package. Run both development and production E2E suites in the
copy when changing this request boundary.

The ssr-i18n fixture has real fr/de/it/ja catalogs in `src/i18n/` and uses the
preset's packaged generator and Vite plugin without an application script or
plugin. The shared fixture App keeps its original message access; the matrix
changes that access to `scenario_greeting` only in its temporary copy, matching
the catalog ID convention without editing the shared App. Its smoke checks the
root redirect, the German page, Content-Language and cookie persistence. The
request negative probes are `request-target` and `request-step` on ssr-i18n, and
`request-plain` on ssr-plain, selected with SCENARIO_MUTATION.

Navigation probes use `SCENARIO_MUTATION=navigation-provider` and
`locale-setter` with `client-only / isolated$`, and `locale-tag` with
`ssr-i18n / isolated$`. Each must fail. The first rewires the installed
navigation module to the runtime's generated test provider, so run the runtime
tests or root validate first to generate it. The second removes only the
single-language setter from the installed tooling. The third changes the
expected HTML tag. The SSR smoke normally checks fr-FR and de-DE. Mutations
affect only owned temporary installations and are removed in finally.

## Optional runtime theme

The ssr-i18n fixture configures the runtime theme, renders a script with a nonce
matching CSP, and checks no explicit class without a cookie and dark class plus
dark theme-color with the cookie. The other scenarios reject runtime theme
modules in all bundle audits. Select `ssr-plain / isolated$` with
`SCENARIO_MUTATION=theme-import`, or `ssr-i18n / isolated$` with `theme-nonce`
or `theme-color`, to prove the assertions fail.

The boilerplate configures theme once in `src/constants/theme.ts`. Its theme
adapters, types and primitive tests moved to the runtime package, which now runs
node and happy-dom projects. UI and CSS remain in the copy. See
[ADR 0024](ADRs/0024-runtime-theme.md).

## Client-only build in a browser

The `client-only / isolated` case also opens its build in a browser, after the
default build and its audits. It rewrites the installed copy as the
[no-server guide](tooling/no-server.md) shows, lints and type-checks it, builds
it with the base `/meu-repo/` and with `./`, serves the first over HTTP from
that folder and opens the second from `file://` with
`--allow-file-access-from-files`. Only this case runs it, and not under a
`SCENARIO_MUTATION`. It launches the Chromium of Playwright, or the Chrome of
the runner on CI, so `vp run validate` needs one of them. To run it alone, build
the packages and select it:

```bash
vp run build
node --test --test-timeout=180000 --test-name-pattern='client-only / isolated$' packages/solid-tooling/src/tarball/__tests__/tarball.scenarios.test.ts
```

See [ADR 0036](ADRs/0036-no-server-mode.md) for what it proves and what it
leaves to a real app shell.

## Runtime server errors

The seven server error modules and their unit tests live in
`packages/solid-runtime/src/infra/server/`. The application retains its thin
`src/infra/server/configureServerErrors/index.ts` setup and colocated public
message catalogs. Publication-controller integration stays in the application;
runtime test helpers live in `tooling/testing`, excluded from coverage and
publication. See [ADR 0028](ADRs/0028-runtime-server-errors.md).

The root validation includes the backend policy tests through the tooling
package's `test` script. They exercise nine import restrictions and five private
API type checks, including variable and spread uses of `allowControl`.

Both SSR scenarios load serverSetup and expose `/server-error`, localized in the
i18n fixture. The smoke rejects private markers in the full body and in the
preview's stdout and stderr after process closure, and requires a fixed
`[server-error]` log line. German uses its catalog; the Italian callback throws
and must produce the English default. Public error identity and render
observation are checked through the installed package entries. Each SSR case
then imports a server module from the client entry and requires a boundary
plugin build failure.

Run optional `SCENARIO_MUTATION=error-body` or `error-log` probes with
`--test-name-pattern='ssr-plain / isolated$'`. They mutate only the installed
runtime in the owned temporary application after lint and unit tests. Each must
fail at its body or log marker assertion, respectively. Normal validation does
not set the variable. Commands remove inherited `NODE_ENV`, use bounded
deadlines and verify the owned PID and process group before termination.

Run the copy's full check, Node types, dead-code, coverage, tooling and both E2E
suites separately from package builds and the installed matrix. The existing
BackendError, OutsideError and OutdatedPage tests and production log teardown
remain required for this boundary.

## Runtime middleware and entry helpers

The copy calls `createMiddleware({ security, extra, document })` from the
runtime, binding its security instance and Markdown adapter. The runtime owns
failure containment, its request-locals declaration and 54 former application
tests. The copy retains all composed-chain assertions and E2E fixtures. The SSR
entries use `createRenderOptions()`; the client entry uses
`prepareClientLocale()` and retains outdated-page detection and its HMR cleanup.
The authored trees and Document's client-entry literal stay unchanged.

Both installed SSR scenarios use the same factory and entry helpers, with no
translation provider in ssr-plain. Their smoke also checks middleware failures
before and after rendering, bodyless controls, public messages and security
headers; the drained preview log must contain the filtered middleware line.
Client-only tests exercise client preparation without translations.

Optional `SCENARIO_MUTATION=middleware-body` and `middleware-headers` probes on
`ssr-plain / isolated$` must fail the body-marker and failure-header assertions.
Mutations and fixture instrumentation live in
`packages/solid-tooling/src/tarball/scenario-mutations.ts` and only modify
temporary installations. A runtime chain test requires security before the
terminating API handler. See [ADR 0029](ADRs/0029-runtime-middleware-chain.md).

## Runtime SEO

The copy's route metadata resolver, head publisher, JSON-LD serializer and
robots factory live in the runtime with 41 migrated executable tests and the
exclusive-mode type test. Application adapters inject editorial values and the
Markdown alternate callback. The sitemap service and publication controller are
runtime factories, as are Markdown and llms. Artifact writers belong to compiled
tooling. The application owns one controller shared by both publication
workloads, plus editorial values and route wrappers. Runtime tests also cover
optional fields and hostile strings in both site and custom structured data.
Keep the copy's StructuredData security E2E gate.

SSR plain now renders metadata and JSON-LD on `/` and `/catalog/42`, and serves
robots GET/HEAD and an unprefixed sitemap with array and partitioned sources.
Its `isolated-meta-only` profile uses an explicit site URL, no origin
environment variable and no robots route. Both invalid scheme and path origins
must fail enabled SEO with a named diagnostic; the meta-only profile builds
successfully with those same unused values.

The build audit rejects SEO modules in client-only and robots/sitemap server
modules in every client graph. SSR i18n verifies all four locale alternates and
`x-default`. The `isolated-without-sitemap` plain profile keeps robots and
publication enabled but requires no sitemap route, service module, robots
announcement or static header rule. `SCENARIO_MUTATION=sitemap-import` with
`ssr-plain / isolated-without-sitemap$` plants a used server import; the build
audit must fail. Run `SCENARIO_MUTATION=seo-import` with
`client-only / isolated$` to plant a used import in the owned temporary
application; the audit must fail. The smoke and mutations are separate modules
under `src/tarball`, keeping the matrix runner focused on orchestration. See
[ADR 0031](ADRs/0031-runtime-seo-core.md) and
[ADR 0033](ADRs/0033-runtime-sitemap-publication.md).

## Packaged environment schemas

`ssr-plain` uses `serverEnv` from `@evertondgn/solid-runtime/env`, adds
`SCENARIO_LABEL` and `VITE_SCENARIO_LABEL`, and declares no direct Valibot
dependency. It reuses the fragment's nonempty-string validator for those
application keys. The other fixtures keep no `env.ts`. Both linkers load the
installed fragment in plain Node, require the old tooling export to be absent,
and check exact inferred types, including optional numeric `PORT`, and confirm
that the client type exposes only its public key. A first build generates
declarations before lint and TypeScript on the clean installation; the later
instrumented build checks the bundle graph.

The preview smoke reads the application's server variable through an `extra`
step of the middleware factory and checks a value different from the build
environment. The public value is baked into the HTML. The default
`ssr-plain / isolated` case also starts preview with `PORT=abc`, requests the
lazy server and requires HTTP 500 plus the boot diagnostic naming `PORT`. It
then injects a used server env import into the client entry and requires the
plugin's boundary error, restores the entry, and runs the existing runtime
server-only probe. These negative checks run in normal `validate`, in the
`isolated` linker only; the `hoisted` case runs the plain smoke. See
[ADR 0030](ADRs/0030-packaged-environment-schemas.md) and the
[environment API](../packages/solid-tooling/docs/app-config.md#optional-environment-validation).

## Packaged fonts

The copy declares its two Inter subsets in `fonts.ts` and passes that data to
`defineSolidApp`. `FontLinks` replaces its manual preload;
`src/theme/tokens/fonts.css` retains only typography tokens. The binaries,
family, weight range, style, display and Unicode ranges remain the same.

The installed client-only and SSR plain fixtures generate a 448-byte original
CC0 WOFF2 font from `src/tarball/font-fixture.ts`, without a new dependency.
Both linkers audit single emission, external CSS, absence of inline style and
exact CSS/preload hash equality. SSR i18n retains the no-font case and rejects
font assets, face declarations and bundled runtime font modules. The fonts
checks add no case to the matrix.

Use `SCENARIO_MUTATION=fonts-href` or `fonts-inline` with
`ssr-plain / isolated$`, and `fonts-import` with `ssr-i18n / isolated$`, to
prove the corresponding audit fails. These mutate only the temporary
installation. Run the copy's test suites separately from package builds and the
matrix; its production E2E checks the real CSP. See
[ADR 0032](ADRs/0032-packaged-fonts.md) and the
[font API](../packages/solid-tooling/docs/fonts.md).

## Markdown and llms publication

The runtime owns pure path, listing, selection and serialization tests. The
compiled tooling owns prerender and artifact tests. The copy retains
integration, patch regressions and end-to-end assertions. Configure publication
through `seo`; `publication` is removed and `extend` no longer constructs the
pipeline.

The installed matrix adds five SSR plain profiles under the isolated linker:
`isolated-markdown-only`, `isolated-llms-only`, `isolated-publication-off`,
`isolated-dynamic-only` and `isolated-dynamic-llms`, the only one whose Markdown
responses announce `llms.txt` in `Link`. The all-enabled cases still run with
both linkers, with and without i18n. See
[Installed application scenarios](#installed-application-scenarios) for the full
matrix and its separate checks. `SCENARIO_MUTATION=llms-budget` on
`ssr-plain / isolated$` must fail the build; `llms-link` and `llms-module` on
`ssr-plain / isolated-publication-off$` must fail the bundle/config audit. See
[ADR 0034](ADRs/0034-runtime-markdown-publication.md).

## Updating the generator template

Assign each new tracked app path and its external imports in
`packages/create-solid/features.json`. Review whole-file variants against
`packages/create-solid/variant-sources.json`. Stage the app changes first, then
record the Git tree from the index in the same commit. From the repository root:

```sh
tree=$(git write-tree)
git rev-parse "$tree:apps/boilerplate" > packages/create-solid/app-tree.txt
```

After committing the app and its digest, run `vp run build`. In
`packages/create-solid`, run `node tooling/parity.ts --update` and review the
changes in `expected.<manager>.diff` before committing them. The parity test
reads the app from the current commit and generates the comparison tree from the
packed CLI.

Each reduced profile differs from its parent by one named feature or mode. The
fast matrix checks each changed Markdown section and section order against
`packages/create-solid/guide-edits.txt`. After reviewing a change to the guide
edits, run `node tooling/review-guide-ownership.ts` in the generator package and
review the affected owners, documents and sections before committing the list.

The tracked application exercises the workspace source. Run package tests at the
root when editing lint policies in `packages/solid-tooling/src/` or runtime
helpers in `packages/solid-runtime/src/`. Root validation also checks the
tarballs against installed applications. The generated application installs
registry pins and configures its own hooks. While the generator is private,
template changes cannot release it. Once it joins the group, a `fix` or `feat`
that updates its template digest will trigger a linked release.
