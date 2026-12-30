# Changelog

## [0.15.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.14.1...solid-tooling@0.15.0) (2026-12-30)


### Features

* **tooling:** lint every application from the root of a monorepo ([3f67516](https://github.com/everton-dgn/solidjs_base/commit/3f67516175e9a37aab979832300e6c3669960764))
* **tooling:** take options of the Solid, routing and icons plugins ([18ca84a](https://github.com/everton-dgn/solidjs_base/commit/18ca84af76fab9feb7627f0a71ac391b3e8e0526))
* **tooling:** take the CSS conventions of an application as options ([4e91757](https://github.com/everton-dgn/solidjs_base/commit/4e91757093d579eb3be3e0f5f565de40624d3c60))
* **tooling:** take the extensions of the routes in the Knip config ([d9dd121](https://github.com/everton-dgn/solidjs_base/commit/d9dd1217e3c2064731a76f3b1ec1995077bb8643))


### Bug Fixes

* **tooling:** match the folders of each application in the monorepo lint ([bef2438](https://github.com/everton-dgn/solidjs_base/commit/bef24388b58bda291fb4d3ef55266049329e10b0))
* **tooling:** prefer the longest declared subject of a test name ([c2fb447](https://github.com/everton-dgn/solidjs_base/commit/c2fb44755af76bcac261914a4762097d50ba93c7))

## [0.14.1](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.14.0...solid-tooling@0.14.1) (2026-12-29)


### Miscellaneous Chores

* **solid-tooling:** Synchronize solid packages versions

## [0.14.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.13.0...solid-tooling@0.14.0) (2026-12-28)


### Features

* **tooling:** report a CSS Module class that does not exist ([73ed8b0](https://github.com/everton-dgn/solidjs_base/commit/73ed8b0b5b198827ea0f0c14e4fa586f33a2675b))

## [0.13.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.12.0...solid-tooling@0.13.0) (2026-12-27)


### ⚠ BREAKING CHANGES

* **tooling:** Vite+ 1.12.0 enables the lint rule vite-plus/vitest-matcher-types, which reports a custom matcher declared in Assertion<T>, and vp check --fix does not change the declaration. Declare the matcher in Matchers<R, T> of vite-plus/test, with R as its return type, as docs/testing.md shows.
* **tooling:** @evertondgn/solid-tooling installs the @evertondgn/vite-plugin-solid-icons of the same version, which takes @solidjs/web 2.0.6 as its exact peer, up from 2.0.5. Update Solid as the notes of the @evertondgn/solid-runtime of the same version describe.
* **tooling:** @evertondgn/solid-tooling takes vite-plus 1.12.0 as its exact peer, up from 1.11.1. Run vp run update-base in the application, which moves vite-plus and the vite alias together. The new Oxlint, Oxfmt and tsrs can report or reformat code that passed before, so run vp check --fix --continue-on-error once. A mirror set in NPM_CONFIG_REGISTRY no longer serves the package manager that Vite+ downloads: set it in VP_PM_REGISTRY or in the npm configuration of the user.

### Bug Fixes

* **tooling:** record the overrides of Solid 2.0.6 for update-base ([b252553](https://github.com/everton-dgn/solidjs_base/commit/b252553eb32be45988580759b5f57f99db80bb5e))
* **tooling:** require Vite+ 1.12.0 ([906421c](https://github.com/everton-dgn/solidjs_base/commit/906421ce8ebedb0391e58a21661eaec1b0c92ace))
* **tooling:** update Knip to 6.58.0 and Stylelint to 18.3.0 ([3de0f13](https://github.com/everton-dgn/solidjs_base/commit/3de0f138e29a14d8309e7551c20399a340dbf7aa))
* **tooling:** update Knip to 6.59.0 ([15abc44](https://github.com/everton-dgn/solidjs_base/commit/15abc449d52c3ab2fc9ff8b12f7fc921382b8c99))
* **tooling:** update Nitro to 3.0.26122300, whose development server asks other devices for an access code ([1aa9042](https://github.com/everton-dgn/solidjs_base/commit/1aa90428fcb85b788013431b3abb02daf7877b17))


### Documentation

* **tooling:** describe the types of a custom matcher ([a2e632e](https://github.com/everton-dgn/solidjs_base/commit/a2e632eacd2da2b1e86cc10015e9c8f0d46e8900))
* **tooling:** say that an update of the tooling also moves Solid ([310d073](https://github.com/everton-dgn/solidjs_base/commit/310d073ed9ef6614a9fbc75fdcb3772d9ad2c5ba))

## [0.12.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.11.0...solid-tooling@0.12.0) (2026-12-21)


### ⚠ BREAKING CHANGES

* **tooling:** @evertondgn/solid-tooling takes @inlang/paraglide-js 3.5.1 as its exact optional peer, up from 3.2.2. An application with translations updates @inlang/paraglide-js to 3.5.1 and @inlang/plugin-message-format to 4.6.4 together. From Paraglide 3.3, the catch-all path of localizeUrl and deLocalizeUrl applies trailingSlash.
* **tooling:** @evertondgn/solid-tooling takes vite-plus 1.11.1 as its exact peer, up from 1.7.0. Run vp migrate in the application to update vite-plus, the vite alias and Vitest. Oxfmt 0.83 formats negated conditions differently, and Oxlint 1.98 reports more test blocks without a blank line around them, so run vp check --fix once.
* **tooling:** @evertondgn/solid-tooling declares Node 26.15.1 or later in engines.node, up from 26.13.1. Run the application, its scripts and its CI on Node 26.15.1 or a later 26.x version. A package manager that checks engines warns about, or refuses, an older Node.
* **tooling:** @evertondgn/solid-tooling installs @evertondgn/vite-plugin-solid-icons 0.12.0, which takes @solidjs/web 2.0.5 as its exact peer. Update Solid as the notes of @evertondgn/solid-runtime 0.12.0 describe.
* **tooling:** @evertondgn/solid-tooling installs @playwright/test and playwright 1.66.1, up from 1.65.1, and valibot 1.6.0, up from 1.5.0. An application that declares any of them updates it to the same version: the Playwright config of the tooling and the tests of the application have to load the same @playwright/test, and with two copies `playwright test` stops with "Requiring @playwright/test second time". Then install the matching Chromium with `vp run playwright install chromium`.
* **tooling:** Nitro 3.0.261211-rc counts a route that throws during the prerender as a failure, and the tooling stops the build on it wherever it prerenders, as with `output: 'static'`. Fix such a route before updating.
* **tooling:** with `output: 'static'`, the node test project no longer answers a page request with the locale redirect of a server, which a static output does not have, so a test that expects that 307 requests the path with the locale. The type of `seo` there accepts `sitemap` and `markdown` only with `static: true`, as the build already required.

### Features

* **tooling:** add update-base to move an application to a release. An application on 0.11.0 or earlier does not have the command yet, so it updates to 0.12.0 once by hand, as [Update the packages by hand](https://github.com/everton-dgn/solidjs_base/blob/main/docs/manual-update.md) describes ([9fe829a](https://github.com/everton-dgn/solidjs_base/commit/9fe829a36e7d76e220d4aac8f0a7dfbbeab593d3))


### Bug Fixes

* **tooling:** find the commitlint parser in an installation without hoisting ([ddf6510](https://github.com/everton-dgn/solidjs_base/commit/ddf6510964f15cd0e7cf0ed6d350d7023c2c886d))
* **tooling:** follow the static output in the node tests and in the seo types ([be7b7d3](https://github.com/everton-dgn/solidjs_base/commit/be7b7d3add6314b7d20442a7680521a56920d5ec))
* **tooling:** give Knip and Stylelint the literal path of a folder with glob characters, such as app (web), also when the CSS check runs inside it ([ccc4412](https://github.com/everton-dgn/solidjs_base/commit/ccc4412a310d73b661b82a0293e3141154b096db))
* **tooling:** give the node test project the Node build of a package that publishes JSX, which Vite 8.4 resolves to its source through the solid condition of the tsconfig ([cd2e417](https://github.com/everton-dgn/solidjs_base/commit/cd2e417c90c3d8fec8cbdcf5dfa41bc89993a547))
* **tooling:** keep the doctor report when a package is damaged and check every icon import ([218e522](https://github.com/everton-dgn/solidjs_base/commit/218e5228153aaa94b145e798aa672bbe17c5e625))
* **tooling:** leave the production tests out of the load project ([10b76fd](https://github.com/everton-dgn/solidjs_base/commit/10b76fde46fa0c5a70dad428016500f429288b7f))
* **tooling:** name defineSolidApp and the missing requirement in every configuration error ([ab6993e](https://github.com/everton-dgn/solidjs_base/commit/ab6993e3825d5aa7f2d7814ecdc4e420e2961011))
* **tooling:** name the extension of an e2e test in the lint message ([85fd123](https://github.com/everton-dgn/solidjs_base/commit/85fd123022619b91a458ece613fdc6ae31d56aff))
* **tooling:** read every module extension and the pnpm overrides in doctor ([f6a2df7](https://github.com/everton-dgn/solidjs_base/commit/f6a2df76f3e4fd9478eb3fb3d3f503177bd84929))
* **tooling:** read the npm and pnpm installation files in the doctor and the task cache ([ada1a57](https://github.com/everton-dgn/solidjs_base/commit/ada1a574b9f2a736d833976ee73922f8cb5f4ec3))
* **tooling:** refuse a message catalog that is not UTF-8 ([610a0dc](https://github.com/everton-dgn/solidjs_base/commit/610a0dca889e16e1047632615007058185c6ee5a))
* **tooling:** refuse an end-to-end test in a .tsx file, which Playwright does not collect ([1c7e18d](https://github.com/everton-dgn/solidjs_base/commit/1c7e18dbd10ade5996c50cd45f5ca372d4cc8348))
* **tooling:** reload a font file that was removed and created again ([9e90525](https://github.com/everton-dgn/solidjs_base/commit/9e905256413afcbbdc0746c434d5c0180a949e93))
* **tooling:** require Node 26.15.1 ([00d2b7c](https://github.com/everton-dgn/solidjs_base/commit/00d2b7cd0848706884500309417c2c4dae80335b))
* **tooling:** require Paraglide 3.5.1 and use the Inlang SDK 4.3.2 ([86cf01a](https://github.com/everton-dgn/solidjs_base/commit/86cf01a098bc8914d6b26f286aa7e14dd6f7b998))
* **tooling:** require Vite+ 1.11.1 ([9bc8995](https://github.com/everton-dgn/solidjs_base/commit/9bc899585ac75dd977fa17d302cfeb4b6bc8dbc5))
* **tooling:** run the server log suite alone and read the base URL of Playwright as written ([0a3f655](https://github.com/everton-dgn/solidjs_base/commit/0a3f655fa7dc68f9918a2cbfee037c55882acd49))
* **tooling:** run typecheck-node again when any tsconfig of the application changes ([590e559](https://github.com/everton-dgn/solidjs_base/commit/590e55971bff603b54218e45d1b8e1f36885f297))
* **tooling:** serve fonts with a name that the URL encodes and read them again after a failed read ([a3da60d](https://github.com/everton-dgn/solidjs_base/commit/a3da60d67f6bad45af70baf2d142867454b4a08e))
* **tooling:** start the second server of the publication load suite ([627806b](https://github.com/everton-dgn/solidjs_base/commit/627806b54e6c2d0272d1bedd93f1956e1f47ab7d))
* **tooling:** update Knip to 6.56.2, Stylelint to 18.2.0, commitlint to 21.3.0, Lefthook to 2.3.3 and Playwright to 1.66.1 ([0db0411](https://github.com/everton-dgn/solidjs_base/commit/0db0411f0d0c14b039a7d8101a93921170b3cea3))
* **tooling:** update Nitro to 3.0.261211-rc: a HEAD request to a path without a GET route and a method that a route does not accept get 405, readBody refuses multipart/form-data with 415, a path with a raw backslash or dot segments gets 400 on Node, static assets get ETag, Vary and Range, and the static server sends .md files as text/markdown ([9826e1c](https://github.com/everton-dgn/solidjs_base/commit/9826e1c40f1104d90d69968d34e6bc4274ffc07a))

## [0.11.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.10.0...solid-tooling@0.11.0) (2026-11-28)


### Features

* **tooling:** cover the preset features, tasks and lint in the application skill ([0227e2e](https://github.com/everton-dgn/solidjs_base/commit/0227e2e0f4db1c8577ca5ac51841dcd24a4f2f5d))
* **tooling:** diagnose installations and maintain application instructions ([e181baa](https://github.com/everton-dgn/solidjs_base/commit/e181baa3bd7fdb80ec823cec40bc17607cea9464))
* **tooling:** export the Paraglide compiler profile of the boilerplate ([25ac4b6](https://github.com/everton-dgn/solidjs_base/commit/25ac4b674803bf5a772148cfb4b429bcd60b74f8))
* **tooling:** prerender SSR applications for static hosting ([ea6781f](https://github.com/everton-dgn/solidjs_base/commit/ea6781fa0f4a9b963630eca93887471938f68e5f))
* **tooling:** print the doctor report in sections ([4ef167b](https://github.com/everton-dgn/solidjs_base/commit/4ef167b48d7d614c0f9edaf58bde7c6755e2a1c3))
* **tooling:** take the Solid diagnostics choice in the preset ([394eee8](https://github.com/everton-dgn/solidjs_base/commit/394eee849e9144046ae3ef355a68ef0ad3281b03))


### Bug Fixes

* **tooling:** align static build types with package conventions ([3021d34](https://github.com/everton-dgn/solidjs_base/commit/3021d348550654bce521e56c8dcb6cadc4187ba9))
* **tooling:** allow undefined server settings in static output ([3ac0a02](https://github.com/everton-dgn/solidjs_base/commit/3ac0a02c8abd3d762b37ca0ee632924973cf8abf))
* **tooling:** buffer only prerender requests ([dee0890](https://github.com/everton-dgn/solidjs_base/commit/dee0890eca29f9db52481f2123cd53a5b9dbd501))
* **tooling:** check the compiler against its declared range ([f4ec3aa](https://github.com/everton-dgn/solidjs_base/commit/f4ec3aabe9bbe7a2f00d8ccd4570d1bf7ccd2e58))
* **tooling:** distinguish prerender integrity failures ([ff5c9df](https://github.com/everton-dgn/solidjs_base/commit/ff5c9df474477de49c80d8ac1a227bc2c04d8893))
* **tooling:** document backend and route lint exceptions ([59c89d3](https://github.com/everton-dgn/solidjs_base/commit/59c89d3ad3bb893972c976e90a118482ecd31b33))
* **tooling:** hash scripts in nested template contents ([4781d4b](https://github.com/everton-dgn/solidjs_base/commit/4781d4bd2e0a27836262e734152bfba443b4e2f4))
* **tooling:** ignore workspace settings rewritten by pnpm ([54e0c89](https://github.com/everton-dgn/solidjs_base/commit/54e0c89b1c2bd9c90baaa36daf9953f46da6c897))
* **tooling:** inspect public files after prerender completes ([4cb9f98](https://github.com/everton-dgn/solidjs_base/commit/4cb9f98cffe2e34b1c0479963a95bd3d54d54f95))
* **tooling:** prerender localized error pages ([d1b6fc8](https://github.com/everton-dgn/solidjs_base/commit/d1b6fc8b413de2a734b3c3df472621daf24f4704))
* **tooling:** preserve diagnostic evidence across partial reads ([f1f8b26](https://github.com/everton-dgn/solidjs_base/commit/f1f8b26c9cbb53fb69e9084b27214b9b862f62e5))
* **tooling:** preserve the instructions BOM when checking managed markers ([d6cff97](https://github.com/everton-dgn/solidjs_base/commit/d6cff9783df54b956931095d59ae3fc9abbb8a78))
* **tooling:** put the pointer at the top when Vite+ appended its block ([58b6c48](https://github.com/everton-dgn/solidjs_base/commit/58b6c486afedddcbaf9079210ad4fc437fc687c3))
* **tooling:** refuse block markers below any code fence ([ca45603](https://github.com/everton-dgn/solidjs_base/commit/ca4560331a58db4d743d7b8a57924c2ea08f6b18))
* **tooling:** require a 404 response from the root catch-all ([6791820](https://github.com/everton-dgn/solidjs_base/commit/679182063d5b6b08e8eaf8b4f8ff1502adad86d6))
* **tooling:** resolve recovery commands from the application ([ff4259d](https://github.com/everton-dgn/solidjs_base/commit/ff4259ddcbb06006b33cf3fd77f88b8a6a272062))
* **tooling:** resolve static page locales from the URL ([936701d](https://github.com/everton-dgn/solidjs_base/commit/936701deaef451547ba1db772a2cf6f95c9a22a3))
* **tooling:** satisfy static output lint checks ([d56b6af](https://github.com/everton-dgn/solidjs_base/commit/d56b6af8d69ecb581ba559ae8180e5356e5cedef))
* **tooling:** skip prerender parsing for nonce-free markup ([b3ffb5c](https://github.com/everton-dgn/solidjs_base/commit/b3ffb5ccb9000fd6ccf9c941eee8913e7dbae6f1))
* **tooling:** track root TypeScript files in the Node type check ([1b6fe33](https://github.com/everton-dgn/solidjs_base/commit/1b6fe33e9d0465a35a024d85775529099adfd3cc))
* **tooling:** update DOM matchers and Knip ([abcb3ae](https://github.com/everton-dgn/solidjs_base/commit/abcb3ae6e44841e54ef697e63a2e0360e7660696))
* **tooling:** update Knip and stylesheet and Solid lint dependencies ([f4f1c53](https://github.com/everton-dgn/solidjs_base/commit/f4f1c537998b3f25147ca1ea0178267dab7a96cb))
* **tooling:** validate static pages and emit their CSP hashes ([6ef4276](https://github.com/everton-dgn/solidjs_base/commit/6ef42769820b02f3d16c46311361e5d1cd3f7db1))
* **tooling:** warn about oversized static CSP unions ([2ada0ee](https://github.com/everton-dgn/solidjs_base/commit/2ada0eeab667825058c17187d2fe95d4c9b1d5eb))
* **tooling:** write the pointer block at the top of AGENTS.md ([2d9609b](https://github.com/everton-dgn/solidjs_base/commit/2d9609b44a35a50bddfdfb7657b1039d6413acc1))

## [0.10.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.9.0...solid-tooling@0.10.0) (2026-11-18)


### ⚠ BREAKING CHANGES

* **tooling:** the lint preset of @evertondgn/solid-tooling warns when dynamicComponent is imported from @solidjs/web, and the preset denies warnings, so the check fails until the import comes from solid-js.
* **tooling:** @evertondgn/solid-tooling installs @solidjs/vite-plugin 3.0.1, which requires solid-js and @solidjs/web 2.0.0. Update solid-js, @solidjs/web and @solidjs/router to 2.0.0 together, with the overrides of @solidjs/signals and @solidjs/compiler at the same version.

### Bug Fixes

* **tooling:** require Solid 2.0.0 ([29dbfac](https://github.com/everton-dgn/solidjs_base/commit/29dbfac85426c9938e5264d9b07a6b62fca148d5))
* **tooling:** update eslint-plugin-solid to 0.20.0 ([003bad5](https://github.com/everton-dgn/solidjs_base/commit/003bad50aa1a37b0eed634dd2587a1c0207acda8))

## [0.9.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.8.0...solid-tooling@0.9.0) (2026-11-17)


### ⚠ BREAKING CHANGES

* **tooling:** @evertondgn/solid-tooling registers a tsrs task in place of tsc and no longer installs typescript. Replace vp run tsc with vp run tsrs, and the packaged command node_modules/@evertondgn/solid-tooling/dist/cli.mjs tsc with its tsrs form. tsrs has no --init and no --showConfig, and its --watch does not run on Windows.
* **tooling:** @evertondgn/solid-tooling requires vite-plus 1.7.0. Update vite-plus and the vite alias together, with vp migrate or by setting the alias to the output of npm view vite-plus@1.7.0 dependencies.vite.

### Features

* **tooling:** check the types with tsrs instead of tsc ([29b1f44](https://github.com/everton-dgn/solidjs_base/commit/29b1f4461e4c6a349977ae5c155c06dd7eafe63c))


### Bug Fixes

* **tooling:** require Vite+ 1.7.0 ([b6e8bb2](https://github.com/everton-dgn/solidjs_base/commit/b6e8bb2ae0c3f7638c60caa7d88384f49598b122))

## [0.8.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.7.0...solid-tooling@0.8.0) (2026-11-16)


### ⚠ BREAKING CHANGES

* @evertondgn/solid-runtime and @evertondgn/vite-plugin-solid-icons take @solidjs/web 2.0.0-rc.23 as their exact peer, and @evertondgn/solid-tooling installs that version of the icons plugin, so an application on Solid 2.0.0-rc.21 no longer meets them. Update solid-js and @solidjs/web to 2.0.0-rc.23 together, with the overrides of @solidjs/signals and @solidjs/compiler at the same version, and remove a patchedDependencies entry for @solidjs/web@2.0.0-rc.21: the new version ends a render whose default serializer fails synchronously before the first flush, and a render abandoned inside its first write no longer ends the Node process. The types of HydrationContext no longer declare serialize; write hydration values through getHydrationWriter of @solidjs/web.
* **tooling:** @evertondgn/solid-tooling declares Node 26.13.1 or later in engines.node. Run the application, its scripts and its CI on Node 26.13.1 or a later version. A package manager that checks engines warns about, or refuses, an older Node.
* **tooling:** @evertondgn/solid-tooling installs @types/node 26, so an application type-checks against the Node 26 API. Run the application on Node 26, the line the packages declare in engines.node.
* **tooling:** defineSolidApp loads `@evertondgn/vite-plugin-solid-icons` in place of `unplugin-icons`, which the tooling no longer installs; an application that imports `unplugin-icons` itself declares it in its own `package.json`. To migrate, as [Migrating from `~icons/`](https://github.com/everton-dgn/solidjs_base/blob/main/docs/tooling/app-config.md#migrating-from-icons) describes: replace each `~icons/<collection>/<name>` import with `icon:<collection>/<name>`; `icon:<collection>` also exports each icon by its name. Delete the declaration of the `~icons/*` modules, such as `src/@types/icons.d.ts`: the `app-env` types of `tsconfig.app.json` declare the `icon:` imports and `@evertondgn/vite-plugin-solid-icons/types`, so an application with its own `types` list keeps `@evertondgn/solid-tooling/app-env` there and does not declare the plugin. Add `src/icon-collections.d.ts` to `.gitignore`: the dev server, the build and the new `icons-generate` task write the typed names of every collection there, and `lint-project` and `check-project` run the task first; run `vp run icons-generate` before a `vp lint` or a `tsc` outside these tasks when the application imports icons by name. Only `?raw` is accepted in an import, without a value (`?raw=true` stops the build too): the old plugin turned the other keys of a query into attributes of the `<svg>`, as in `?width=2em`, and the build now stops on any other query, `?url` included; pass the attributes as props of the component, import the file of a folder collection with the `?url` of Vite, or build a data URL from `?raw`. A collection name uses lowercase letters, digits and single hyphens, and another name in `icons` stops the configuration. An import names the SVG file exactly, in its case, where the old loader also tried the camelCase, PascalCase and snake_case names. The build stops on an SVG file with markup that runs code or that a page reads as HTML, such as `<script>`, an event handler attribute, a `javascript:` URL or `<foreignObject>`, and on a file that is not well-formed XML, where the old loader read the file as it was. The folders of `icons` still resolve from `root`, `aria-hidden` is still set on every icon, and the Iconify collections still load by their name; install each one as `@iconify-json/<collection>`, because the declarations of the names and the Knip config know only those packages, not `@iconify/json`.

### Features

* **tooling:** load the icons with @evertondgn/vite-plugin-solid-icons ([c0a36b1](https://github.com/everton-dgn/solidjs_base/commit/c0a36b1eebb8741ed63309ba747c364f0bd4f36b))


### Bug Fixes

* require Solid 2.0.0-rc.23 ([4689ef0](https://github.com/everton-dgn/solidjs_base/commit/4689ef0418142078e13582956e72091b830b6001))
* **tooling:** install the Node 26 types ([5bbabee](https://github.com/everton-dgn/solidjs_base/commit/5bbabee85c9254af062769901fc040ad7fcd35bb))
* **tooling:** require Node 26 ([5e23460](https://github.com/everton-dgn/solidjs_base/commit/5e2346068a16dd0ad0fb363d1eaad6cfe6c7d2cc))
* **tooling:** update Playwright to 1.65.1 ([4ca55aa](https://github.com/everton-dgn/solidjs_base/commit/4ca55aaf2ae93df40787840d8cac915cbaca2f46))

## [0.7.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.6.0...solid-tooling@0.7.0) (2026-11-15)


### Features

* **tooling:** accept a relative base for client-only fonts ([74a3bfb](https://github.com/everton-dgn/solidjs_base/commit/74a3bfba2da97814523bf538a7b71077acd355d1))


### Bug Fixes

* **tooling:** refuse a fonts assetsDir that a host decodes into a parent ([484f4bf](https://github.com/everton-dgn/solidjs_base/commit/484f4bff146a453009e18c6a77faa87ff77a95e2))
* **tooling:** refuse a fonts assetsDir whose URL leaves the output ([a68f4c0](https://github.com/everton-dgn/solidjs_base/commit/a68f4c0213b9d8edced0ee4310c73119a3f861ad))
* **tooling:** refuse a fonts assetsDir with an encoded parent segment ([e18b958](https://github.com/everton-dgn/solidjs_base/commit/e18b95898107ef8cb7a3c289c50a20d9151e21f5))

## [0.6.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.5.0...solid-tooling@0.6.0) (2026-11-15)


### ⚠ BREAKING CHANGES

* **tooling:** the header rules of `/sitemap.xml`, `/sitemaps/pages/**`, `/llms.txt`, `/llms-full.txt`, the Markdown files and `/_markdown/static.json` are no longer emitted by default. Enable each one with its SEO option in `defineSolidApp`: `seo.sitemap` (`true`, or `{ static: true }` for the compiled sitemap artifacts), `seo.llms`, `seo.llmsFull` and `seo.markdown: { static: true }`.
* **tooling:** Remove preset-only @solidjs/vite-plugin, nitro, filesystem-routing, unplugin-icons, knip, happy-dom, playwright, @playwright/test, @vitest/browser-playwright, @vitest/coverage-v8, @vitest/ui, @testing-library/jest-dom, @types/node, typescript, @commitlint/cli and lefthook from application manifests. Keep any library the application imports directly. Use packaged tasks for tool binaries and inherit the package type references. The standalone vitest declaration is unnecessary when using vite-plus/test; keep the Vite/Vitest overrides, Vite+ and application runtime dependencies.
* **tooling:** the dom project no longer starts at `http://localhost/en` in every application. Without `project.inlang/settings.json` it starts at `http://localhost/`. With it, it starts under the base locale of that file, such as `http://localhost/fr`, so an application whose base locale is not `en` changes too. Set `domUrl` to `http://localhost/en` (`test.domUrl` in `defineSolidApp`) to keep the old URL. A settings file that cannot be read or has no `baseLocale` now fails the config, unless `domUrl` is set. `domUrl` skips only that base locale read: with `seo.markdown: { static: true }`, a settings file whose locales cannot be read still fails the config.

### Features

* add runtime locale request seam ([d8fc9cb](https://github.com/everton-dgn/solidjs_base/commit/d8fc9cb16d262c385be1d9c3997ec0d01b8113ec))
* **fonts:** load application fonts through the preset ([8e2d430](https://github.com/everton-dgn/solidjs_base/commit/8e2d430444cdc9ad4e9e0678aa652341c9f2a4ef))
* move localized redirects and request tests into runtime ([4c1ce1f](https://github.com/everton-dgn/solidjs_base/commit/4c1ce1f404a819bdcc38149661023b0b2f27ebfe))
* provide an optional runtime locale module ([025d0d7](https://github.com/everton-dgn/solidjs_base/commit/025d0d77fec027ee582536d321b26d60ce77c633))
* **runtime:** expose locale navigation and language tags ([d7f45c9](https://github.com/everton-dgn/solidjs_base/commit/d7f45c9d85810cf3207ee3eb86ebe81b560e5614))
* **runtime:** package middleware composition and entry helpers ([a65ce01](https://github.com/everton-dgn/solidjs_base/commit/a65ce0189fa3f7fbc0add4cd6165c60d8cbd7764))
* **seo:** add configurable runtime metadata and robots APIs ([08013d8](https://github.com/everton-dgn/solidjs_base/commit/08013d8c7d8f8a3e67d74c5c7a554d5447af1f5f))
* **seo:** package Markdown and publication services ([547b550](https://github.com/everton-dgn/solidjs_base/commit/547b5509d2f2f5b81295287e2c9cfd1333d89657))
* **tooling:** apply the solid condition to source packages in the node test project ([b755c43](https://github.com/everton-dgn/solidjs_base/commit/b755c43e0252703dc71237becdd8187743d8b06a))
* **tooling:** enforce runtime server error boundaries ([8fdc26c](https://github.com/everton-dgn/solidjs_base/commit/8fdc26c575a9a51d719e1f37f0f01733074f4b2c))
* **tooling:** export optional preset environment schemas ([8405450](https://github.com/everton-dgn/solidjs_base/commit/8405450da7e41237896febb56849f51682ccbd1b))
* **tooling:** make sitemap headers opt-in ([137fc27](https://github.com/everton-dgn/solidjs_base/commit/137fc2721f4ae0cea2b8f472c4e2021dd3156a86))
* **tooling:** package i18n generation and preset integration ([eee7002](https://github.com/everton-dgn/solidjs_base/commit/eee700225b3777c816f74b30d364b18e3fe899a7))
* **tooling:** start the dom tests where the application starts ([b853d0d](https://github.com/everton-dgn/solidjs_base/commit/b853d0db0b125dc831b1c9c9b9d00fa15dea302e))
* **tooling:** supply application tools from shared packages ([55722a4](https://github.com/everton-dgn/solidjs_base/commit/55722a444e23748ae045ba25075ef69df944c531))
* **tooling:** turn on SSR, publication and Paraglide only where the app uses them ([7d02f39](https://github.com/everton-dgn/solidjs_base/commit/7d02f399447c89f514c1f89db1f28c160ea117dd))


### Bug Fixes

* **seo:** preserve security responses and publication identity ([be0263e](https://github.com/everton-dgn/solidjs_base/commit/be0263e0745a541464650706c63249616e66171c))
* **tooling:** close server error policy bypasses ([d6883c3](https://github.com/everton-dgn/solidjs_base/commit/d6883c36971f845d0610aa0aa7321a9f49ae16a9))

## [0.5.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.4.0...solid-tooling@0.5.0) (2026-11-13)


### Features

* **tooling:** ship the commitlint config and the Git hooks ([e9a2fd1](https://github.com/everton-dgn/solidjs_base/commit/e9a2fd170da86f20b515fbeddc49764888644585))


### Bug Fixes

* **tooling:** list the configured tools in the package keywords ([bdfe70d](https://github.com/everton-dgn/solidjs_base/commit/bdfe70dce9e116ae695b83a522ad7b6419d4110d))

## [0.4.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.3.0...solid-tooling@0.4.0) (2026-11-13)


### Features

* **tooling:** add a defineSolidApp preset for Vite, Nitro and the vp run tasks ([42efa5c](https://github.com/everton-dgn/solidjs_base/commit/42efa5c04048e956f9901cab5d6b36db46647d68))
* **tooling:** add Knip and Stylelint config factories ([80f4016](https://github.com/everton-dgn/solidjs_base/commit/80f4016673967320465b7e8dedf0bad7c7e68885))

## [0.3.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.2.0...solid-tooling@0.3.0) (2026-11-13)


### Features

* **tooling:** ship Vitest and Playwright configs and an app tsconfig ([5ee49d9](https://github.com/everton-dgn/solidjs_base/commit/5ee49d9dfbbd7512ba00b6f3b070780a73cca341))

## [0.2.0](https://github.com/everton-dgn/solidjs_base/compare/solid-tooling@0.1.0...solid-tooling@0.2.0) (2026-11-12)


### Features

* **tooling:** write rule messages in English ([379e750](https://github.com/everton-dgn/solidjs_base/commit/379e750be87ca5e63f7d9a535e80501478718d14))


### Bug Fixes

* **tooling:** say how to resolve each rule message ([2ea41bd](https://github.com/everton-dgn/solidjs_base/commit/2ea41bd692aa27d4014bcf41af5ed188d6458bf0))

## [0.1.0](https://github.com/everton-dgn/solidjs_base/tree/solid-tooling@0.1.0) (2026-11-12)

First release. It was published by hand, before release-please managed the package.


### Features

* **tooling:** lint and format presets, a TypeScript base config, and the project, backend, architecture and Solid lint plugins ([c7b3de9](https://github.com/everton-dgn/solidjs_base/commit/c7b3de9bc55f321ba062cd43b03a39e61a5908c1))
* **tooling:** resolve eslint-plugin-solid from the package ([2422b35](https://github.com/everton-dgn/solidjs_base/commit/2422b356a33b08adb1df63c3e9649beef45f14de))
* **tooling:** export the CSS filename rule ([78f47c6](https://github.com/everton-dgn/solidjs_base/commit/78f47c6ec890cc93c2d51b1d9150938318c557bc))
