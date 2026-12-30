# Changelog

## [0.15.0](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.14.1...vite-plugin-solid-icons@0.15.0) (2026-12-30)


### Miscellaneous Chores

* **vite-plugin-solid-icons:** Synchronize solid packages versions

## [0.14.1](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.14.0...vite-plugin-solid-icons@0.14.1) (2026-12-29)


### Bug Fixes

* **icons:** update magic-string to 1.5.4 ([dda056c](https://github.com/everton-dgn/solidjs_base/commit/dda056c34833841f9e5957300eb9ba07d5caaff7))

## [0.14.0](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.13.0...vite-plugin-solid-icons@0.14.0) (2026-12-28)


### Miscellaneous Chores

* **vite-plugin-solid-icons:** Synchronize solid packages versions

## [0.13.0](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.12.0...vite-plugin-solid-icons@0.13.0) (2026-12-27)


### ⚠ BREAKING CHANGES

* **icons:** @evertondgn/vite-plugin-solid-icons takes @solidjs/web 2.0.6 as its exact peer, up from 2.0.5. Update solid-js, @solidjs/web and, when the application declares it, @solidjs/diagnostics to 2.0.6 together, and set the overrides of @solidjs/signals to 2.0.6 and of @solidjs/compiler to 2.0.5.
* **icons:** @evertondgn/vite-plugin-solid-icons takes vite-plus 1.12.0 as its exact peer, up from 1.11.1. Update vite-plus and the vite alias of the application with vp migrate.

### Bug Fixes

* **icons:** require Solid 2.0.6 ([8f6b055](https://github.com/everton-dgn/solidjs_base/commit/8f6b0554ad317d3c8c47aeed51a6079125d51270))
* **icons:** require Vite+ 1.12.0 ([6ef52cf](https://github.com/everton-dgn/solidjs_base/commit/6ef52cf8011e8675df87bafa15927f0fa0278e94))
* **icons:** update magic-string to 1.5.3 ([76ad5fb](https://github.com/everton-dgn/solidjs_base/commit/76ad5fb4ec6fc56201e47ddb77b86335544b7e8f))

## [0.12.0](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.11.0...vite-plugin-solid-icons@0.12.0) (2026-12-21)


### ⚠ BREAKING CHANGES

* **icons:** @evertondgn/vite-plugin-solid-icons takes @solidjs/web 2.0.5 as its exact peer, up from 2.0.3. Update solid-js, @solidjs/web and, when the application declares it, @solidjs/diagnostics to 2.0.5 together, and set the overrides of @solidjs/signals to 2.0.5 and of @solidjs/compiler to 2.0.4.
* **icons:** @evertondgn/vite-plugin-solid-icons takes vite-plus 1.11.1 as its exact peer, up from 1.7.0. Update vite-plus and the vite alias of the application with vp migrate.
* **icons:** @evertondgn/vite-plugin-solid-icons declares Node 26.15.1 or later in engines.node, up from 26.13.1. Run the build of the application on Node 26.15.1 or a later 26.x version. A package manager that checks engines warns about, or refuses, an older Node.
* **icons:** the build stops on an SVG file with an element or text before &lt;svg&gt;, where 0.11.0 dropped that part. Remove it from the file.

### Bug Fixes

* **icons:** find the root of an SVG after a lowercase doctype ([0a35f6f](https://github.com/everton-dgn/solidjs_base/commit/0a35f6ff224be23383402d113ee0225509971d70))
* **icons:** find the root of an SVG after a prolog that mentions &lt;svg&gt; ([fb54137](https://github.com/everton-dgn/solidjs_base/commit/fb54137cc89afa60589f0c6ba22e5567f57438f3))
* **icons:** refuse an SVG file with content before its root ([6e7ae0b](https://github.com/everton-dgn/solidjs_base/commit/6e7ae0bbd844f03e1b4c4b45b24cdc1e536bdf13))
* **icons:** require Node 26.15.1 ([c03f5d1](https://github.com/everton-dgn/solidjs_base/commit/c03f5d10128348a19b33e8b0318f605c973dcf03))
* **icons:** require Solid 2.0.5 ([4235725](https://github.com/everton-dgn/solidjs_base/commit/423572523683f9ae476bc79371390cfe0956b2ac))
* **icons:** require Vite+ 1.11.1 ([9bbf305](https://github.com/everton-dgn/solidjs_base/commit/9bbf305291273924ff6e04a879aa9ba3adb78c4b))
* **icons:** update magic-string to 1.5.1 and @iconify/utils to 3.1.8 ([75fa4bf](https://github.com/everton-dgn/solidjs_base/commit/75fa4bf3466d85ad5ea1c098cec8a81155a29181))

## [0.11.0](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.10.0...vite-plugin-solid-icons@0.11.0) (2026-11-28)


### Features

* **icons:** cover imports, collections and names in the icons skill ([ff1778c](https://github.com/everton-dgn/solidjs_base/commit/ff1778c997a18cac07b19da46ee471ec6ef001cb))
* **icons:** ship the icon import skill ([91f4711](https://github.com/everton-dgn/solidjs_base/commit/91f4711bb4b21abb70b3514359d5023f76602990))


### Bug Fixes

* **icons:** accept Solid Web 2.0.3 ([e8ec396](https://github.com/everton-dgn/solidjs_base/commit/e8ec39688a10eaa83028ccaca5a09009a71a4954))
* **icons:** document local imports and conditional suggestions ([caba01a](https://github.com/everton-dgn/solidjs_base/commit/caba01afe5fbc9fea59f8d3e6f04b7b48f1576e5))

## [0.10.0](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.9.0...vite-plugin-solid-icons@0.10.0) (2026-11-18)


### ⚠ BREAKING CHANGES

* **icons:** @evertondgn/vite-plugin-solid-icons requires @solidjs/web 2.0.0. Update solid-js and @solidjs/web to 2.0.0 together, with the overrides of @solidjs/signals and @solidjs/compiler at the same version.

### Bug Fixes

* **icons:** require Solid 2.0.0 ([368cac1](https://github.com/everton-dgn/solidjs_base/commit/368cac1a799ce6d90a446fb786825915a2e7dd94))

## [0.9.0](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.8.0...vite-plugin-solid-icons@0.9.0) (2026-11-17)


### ⚠ BREAKING CHANGES

* **icons:** @evertondgn/vite-plugin-solid-icons requires vite-plus 1.7.0. Update vite-plus and the vite alias together, with vp migrate or by setting the alias to the output of npm view vite-plus@1.7.0 dependencies.vite.

### Bug Fixes

* **icons:** require Vite+ 1.7.0 ([7b1833f](https://github.com/everton-dgn/solidjs_base/commit/7b1833fe52bb84a08e359c73adf20fc0e1c45154))

## [0.8.0](https://github.com/everton-dgn/solidjs_base/compare/vite-plugin-solid-icons@0.7.0...vite-plugin-solid-icons@0.8.0) (2026-11-16)


### ⚠ BREAKING CHANGES

* @evertondgn/solid-runtime and @evertondgn/vite-plugin-solid-icons take @solidjs/web 2.0.0-rc.23 as their exact peer, and @evertondgn/solid-tooling installs that version of the icons plugin, so an application on Solid 2.0.0-rc.21 no longer meets them. Update solid-js and @solidjs/web to 2.0.0-rc.23 together, with the overrides of @solidjs/signals and @solidjs/compiler at the same version, and remove a patchedDependencies entry for @solidjs/web@2.0.0-rc.21: the new version ends a render whose default serializer fails synchronously before the first flush, and a render abandoned inside its first write no longer ends the Node process. The types of HydrationContext no longer declare serialize; write hydration values through getHydrationWriter of @solidjs/web.
* **icons:** @evertondgn/vite-plugin-solid-icons declares Node 26.13.1 or later in engines.node. Run the build of the application on Node 26.13.1 or a later version. A package manager that checks engines warns about, or refuses, an older Node.

### Bug Fixes

* **icons:** require Node 26 ([85c8f11](https://github.com/everton-dgn/solidjs_base/commit/85c8f114efd5610549caddb37cd40dbf4e0777e5))
* **icons:** update magic-string to 1.4.5 ([e935af8](https://github.com/everton-dgn/solidjs_base/commit/e935af8d94becc3f70bea2906a9c129c2dffcd70))
* require Solid 2.0.0-rc.23 ([4689ef0](https://github.com/everton-dgn/solidjs_base/commit/4689ef0418142078e13582956e72091b830b6001))

## [0.7.0](https://github.com/everton-dgn/solidjs_base/tree/vite-plugin-solid-icons@0.7.0) (2026-11-16)

First release. It was published by hand, before release-please managed the package.


### Features

* **icons:** add a Vite plugin that turns icons into Solid components ([abc0631](https://github.com/everton-dgn/solidjs_base/commit/abc06312a448b611f74b949fca60e14cc047869e))
* **icons:** import the icons of a collection by export name ([ccd4a6f](https://github.com/everton-dgn/solidjs_base/commit/ccd4a6f5a49c8e216cfc8d9697115feaf256a5dc))
* **icons:** write the declarations of the named imports ([b4f7ce6](https://github.com/everton-dgn/solidjs_base/commit/b4f7ce622c3d907b2a691a5aed9e881283eb2b45))
* **icons:** follow the files of a folder in the named imports ([c4326ee](https://github.com/everton-dgn/solidjs_base/commit/c4326ee1f407abc920ec8cbba53e7bb081d6bf82))
