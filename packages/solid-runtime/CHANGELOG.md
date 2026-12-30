# Changelog

## [0.15.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.14.1...solid-runtime@0.15.0) (2026-12-30)


### Features

* **runtime:** match the pages of llms.txt without the application router ([d6c72df](https://github.com/everton-dgn/solidjs_base/commit/d6c72df2585f813019db31df5b51a749cbd7fe4a))

## [0.14.1](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.14.0...solid-runtime@0.14.1) (2026-12-29)


### Miscellaneous Chores

* **solid-runtime:** Synchronize solid packages versions

## [0.14.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.13.0...solid-runtime@0.14.0) (2026-12-28)


### Miscellaneous Chores

* **solid-runtime:** Synchronize solid packages versions

## [0.13.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.12.0...solid-runtime@0.13.0) (2026-12-27)


### ⚠ BREAKING CHANGES

* **runtime:** Solid 2.0.6 types the function that reconcile returns as void and, on the server, that function no longer returns the state, as the client already did. Code that uses the result of reconcile(value)(state) reads the state after the call.
* **runtime:** @evertondgn/solid-runtime takes solid-js and @solidjs/web 2.0.6 as its exact peers, up from 2.0.5. Update solid-js, @solidjs/web and, when the application declares it, @solidjs/diagnostics to 2.0.6 together, and set the overrides of @solidjs/signals to 2.0.6 and of @solidjs/compiler to 2.0.5. An application that relied on the Link preload header of the server render, for Early Hints, writes its own.

### Bug Fixes

* **runtime:** require Solid 2.0.6 ([3c00522](https://github.com/everton-dgn/solidjs_base/commit/3c00522b5bd45fae031f48990974440d9c09f9f6))


### Documentation

* **runtime:** point to the changelog of Solid for its own changes ([39c401f](https://github.com/everton-dgn/solidjs_base/commit/39c401f07da5b0d00311d35c5324ff3c5ab6fefa))

## [0.12.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.11.0...solid-runtime@0.12.0) (2026-12-21)


### ⚠ BREAKING CHANGES

* **runtime:** @evertondgn/solid-runtime takes @solidjs/web 2.0.5 as its exact peer, up from 2.0.3. Update solid-js, @solidjs/web and, when the application declares it, @solidjs/diagnostics to 2.0.5 together, and set the overrides of @solidjs/signals to 2.0.5 and of @solidjs/compiler to 2.0.4. It also takes solid-js 2.0.5 and @solidjs/router 2.0.1 as exact peers, and a package manager that checks peers warns about, or refuses, other versions. When the manifest is static, the server render of @solidjs/web 2.0.5 adds preload values for the entry script and styles to the Link header of a page and of its negotiated Markdown, so a test that compares the whole Link header sees them.
* **runtime:** @evertondgn/solid-runtime declares Node 26.15.1 or later in engines.node, up from 26.13.1. Run the application, including its production server, on Node 26.15.1 or a later 26.x version. A package manager that checks engines warns about, or refuses, an older Node.
* **runtime:** @evertondgn/solid-runtime depends on @mdream/js 2.3.0, up from 2.2.0, and valibot 1.6.0, up from 1.5.0. An application that patches @mdream/js 2.2.0, as the boilerplate does for accessible links, moves the patch to the `@mdream/js@2.3.0` key of patchedDependencies with [the patch of the boilerplate](https://github.com/everton-dgn/solidjs_base/blob/main/apps/boilerplate/patches/@mdream%252Fjs@2.3.0.patch): Bun only warns that the old patch no longer applies. An application that declares valibot updates it to 1.6.0, to keep one copy.

### Bug Fixes

* **runtime:** apply the security headers to an extra step that answers by itself ([289913f](https://github.com/everton-dgn/solidjs_base/commit/289913f93e40e9d435c00e5ffd714c07007cd011))
* **runtime:** complete the headers of a response that an extra step returns or replaces ([0ba59e7](https://github.com/everton-dgn/solidjs_base/commit/0ba59e7e2f50d359e2ba1fd905482e964a2759d1))
* **runtime:** declare @solidjs/router as an exact peer ([6b2aeb6](https://github.com/everton-dgn/solidjs_base/commit/6b2aeb6e2da6605144747dff633502e57593bf30))
* **runtime:** declare solid-js as an exact peer ([a89aa4f](https://github.com/everton-dgn/solidjs_base/commit/a89aa4ffe0358085d636c6080ad89020d735cc97))
* **runtime:** keep a relative localized href inside the site ([85361b5](https://github.com/everton-dgn/solidjs_base/commit/85361b5361bb3f9c82bf755ce6372ee21055d966))
* **runtime:** keep a root-relative href with dot segments inside the site ([f3ee36e](https://github.com/everton-dgn/solidjs_base/commit/f3ee36e2376ca220da7786c0b54a2c698cddc5dd))
* **runtime:** keep the base of the page when the document fails without translations ([3a39d28](https://github.com/everton-dgn/solidjs_base/commit/3a39d28c3a80f43903ea87ebbabe443026d995ad))
* **runtime:** report the missing function directory of the sitemap in English ([1090e39](https://github.com/everton-dgn/solidjs_base/commit/1090e3929a21a4844b8a83ac62c1204557d5a3ef))
* **runtime:** require Node 26.15.1 ([79da2b7](https://github.com/everton-dgn/solidjs_base/commit/79da2b7edb81e5763e36f19ff26b367a3479ce58))
* **runtime:** require Solid 2.0.5 ([437c3ed](https://github.com/everton-dgn/solidjs_base/commit/437c3ed38743d5097a0a68180503e47a1116ba5f))
* **runtime:** resolve relative redirects in an application without translations ([d66d9cc](https://github.com/everton-dgn/solidjs_base/commit/d66d9ccf7ac83c9dcdb38e71d7ba26de08ea966c))

## [0.11.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.10.0...solid-runtime@0.11.0) (2026-11-28)


### Features

* **runtime:** accept message functions in route SEO ([beb66b7](https://github.com/everton-dgn/solidjs_base/commit/beb66b7b9f7e2ae7b44f9fc47eaba14a163df840))
* **runtime:** cover the runtime features in the application skill ([d805bd2](https://github.com/everton-dgn/solidjs_base/commit/d805bd24c285b4090a4e343f4dd0cca871f0d336))
* **runtime:** default the theme cookie lifetime and the initial theme ([6af49bc](https://github.com/everton-dgn/solidjs_base/commit/6af49bccd54b673fdfd4c590baf68b86d06be6e9))
* **runtime:** ship the application runtime skill ([5b830d1](https://github.com/everton-dgn/solidjs_base/commit/5b830d1b9c5d3924ed7f549dab6beda3c1c7f113))


### Bug Fixes

* **runtime:** accept Solid Web 2.0.3 ([2bbd40e](https://github.com/everton-dgn/solidjs_base/commit/2bbd40e00ee28236a956dd7ca48a600eabd96a34))
* **runtime:** clarify policy and sitemap source contracts ([0200df2](https://github.com/everton-dgn/solidjs_base/commit/0200df21a564716f3df7566559a4e2f762579d89))
* **runtime:** update Markdown conversion for accessible links ([4acbace](https://github.com/everton-dgn/solidjs_base/commit/4acbacedc2df3fbdf01713136f6aa69aabe98dcf))

## [0.10.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.9.0...solid-runtime@0.10.0) (2026-11-18)


### ⚠ BREAKING CHANGES

* **runtime:** @evertondgn/solid-runtime requires @solidjs/web 2.0.0. Update solid-js, @solidjs/web and @solidjs/router to 2.0.0 together, with the overrides of @solidjs/signals and @solidjs/compiler at the same version.

### Bug Fixes

* **runtime:** require Solid 2.0.0 ([0ac79e0](https://github.com/everton-dgn/solidjs_base/commit/0ac79e023967abd4589da9d49a32edbb93c369b6))

## [0.9.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.8.0...solid-runtime@0.9.0) (2026-11-17)


### Miscellaneous Chores

* **solid-runtime:** Synchronize solid packages versions

## [0.8.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.7.0...solid-runtime@0.8.0) (2026-11-16)


### ⚠ BREAKING CHANGES

* @evertondgn/solid-runtime and @evertondgn/vite-plugin-solid-icons take @solidjs/web 2.0.0-rc.23 as their exact peer, and @evertondgn/solid-tooling installs that version of the icons plugin, so an application on Solid 2.0.0-rc.21 no longer meets them. Update solid-js and @solidjs/web to 2.0.0-rc.23 together, with the overrides of @solidjs/signals and @solidjs/compiler at the same version, and remove a patchedDependencies entry for @solidjs/web@2.0.0-rc.21: the new version ends a render whose default serializer fails synchronously before the first flush, and a render abandoned inside its first write no longer ends the Node process. The types of HydrationContext no longer declare serialize; write hydration values through getHydrationWriter of @solidjs/web.
* **runtime:** @evertondgn/solid-runtime declares Node 26.13.1 or later in engines.node. Run the application, including its production server, on Node 26.13.1 or a later version. A package manager that checks engines warns about, or refuses, an older Node.

### Bug Fixes

* require Solid 2.0.0-rc.23 ([4689ef0](https://github.com/everton-dgn/solidjs_base/commit/4689ef0418142078e13582956e72091b830b6001))
* **runtime:** require Node 26 ([93bc52d](https://github.com/everton-dgn/solidjs_base/commit/93bc52dfb5e5685d914ed33c55da620588bd70c4))

## [0.7.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.6.0...solid-runtime@0.7.0) (2026-11-15)


### Features

* **runtime:** persist the theme choice in localStorage ([319c842](https://github.com/everton-dgn/solidjs_base/commit/319c842a7fa4f23f8112ff0797950759a8bce8f1))
* **runtime:** set theme-color once the meta follows the stored theme script ([0eadfff](https://github.com/everton-dgn/solidjs_base/commit/0eadfff449be17cf6ae9c7f7b8ed670651ec99df))

## [0.6.0](https://github.com/everton-dgn/solidjs_base/compare/solid-runtime@0.1.0...solid-runtime@0.6.0) (2026-11-15)


The version number follows `@evertondgn/solid-tooling`: both packages share the same number from this release on.


### Bug Fixes

* **runtime:** keep the Solid plugin out of production installs ([927cbee](https://github.com/everton-dgn/solidjs_base/commit/927cbee44f67f9c245c561f74b037aac0dedaf79))

## [0.1.0](https://github.com/everton-dgn/solidjs_base/tree/solid-runtime@0.1.0) (2026-11-14)

First release. It was published by hand, before release-please managed the package.


### Features

* **tooling:** apply the solid condition to source packages in the node test project ([b755c43](https://github.com/everton-dgn/solidjs_base/commit/b755c43e0252703dc71237becdd8187743d8b06a))
* **runtime:** move the middleware steps to @evertondgn/solid-runtime ([53415a1](https://github.com/everton-dgn/solidjs_base/commit/53415a1792d432f595c4659cfe7053b91a663abc))
* **runtime:** take the security headers and CSP directives as options ([6e32859](https://github.com/everton-dgn/solidjs_base/commit/6e32859ad9bb901b5395020130b8c3b2fc9a3434))
* **runtime:** refuse at creation a header or directive that cannot be sent ([fda7815](https://github.com/everton-dgn/solidjs_base/commit/fda7815f3b3f3e02fbe57d7fcdaf935316f4cb74))
* provide an optional runtime locale module ([025d0d7](https://github.com/everton-dgn/solidjs_base/commit/025d0d77fec027ee582536d321b26d60ce77c633))
* **runtime:** extract locale URL helpers and Vary merging ([e235eb8](https://github.com/everton-dgn/solidjs_base/commit/e235eb8f5ae5c89577853e555517646ac82679cb))
* add runtime locale request seam ([d8fc9cb](https://github.com/everton-dgn/solidjs_base/commit/d8fc9cb16d262c385be1d9c3997ec0d01b8113ec))
* move localized redirects and request tests into runtime ([4c1ce1f](https://github.com/everton-dgn/solidjs_base/commit/4c1ce1f404a819bdcc38149661023b0b2f27ebfe))
* **runtime:** add configurable opt-in theme modules ([501972c](https://github.com/everton-dgn/solidjs_base/commit/501972c4643cc0960ec262736d1e5edbe7195988))
* **runtime:** expose locale navigation and language tags ([d7f45c9](https://github.com/everton-dgn/solidjs_base/commit/d7f45c9d85810cf3207ee3eb86ebe81b560e5614))
* **runtime:** add server error protection ([bd3a80c](https://github.com/everton-dgn/solidjs_base/commit/bd3a80c3fca46ad88f7a07380ebaa3727b70137f))
* **tooling:** supply application tools from shared packages ([55722a4](https://github.com/everton-dgn/solidjs_base/commit/55722a444e23748ae045ba25075ef69df944c531))
* **runtime:** package middleware composition and entry helpers ([a65ce01](https://github.com/everton-dgn/solidjs_base/commit/a65ce0189fa3f7fbc0add4cd6165c60d8cbd7764))
* **tooling:** export optional preset environment schemas ([8405450](https://github.com/everton-dgn/solidjs_base/commit/8405450da7e41237896febb56849f51682ccbd1b))
* **seo:** add configurable runtime metadata and robots APIs ([08013d8](https://github.com/everton-dgn/solidjs_base/commit/08013d8c7d8f8a3e67d74c5c7a554d5447af1f5f))
* **fonts:** load application fonts through the preset ([8e2d430](https://github.com/everton-dgn/solidjs_base/commit/8e2d430444cdc9ad4e9e0678aa652341c9f2a4ef))
* **runtime:** add injectable sitemap and publication factories ([1a2caa9](https://github.com/everton-dgn/solidjs_base/commit/1a2caa98ab8c16fbf521dfa76f9fec56e61dd306))
* **seo:** package Markdown and publication services ([547b550](https://github.com/everton-dgn/solidjs_base/commit/547b5509d2f2f5b81295287e2c9cfd1333d89657))
