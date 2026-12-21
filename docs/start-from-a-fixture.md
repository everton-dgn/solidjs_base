# Start an application from a fixture

The fixtures are test harnesses, so a copy takes three to five changes. Take the
folder from the tag of the version you install, because the fixtures of `main`
can need a version that is not on npm yet. For 0.11.0:

- [client-only](https://github.com/everton-dgn/solidjs_base/tree/solid-tooling@0.11.0/fixtures/apps/client-only)
- [SSR](https://github.com/everton-dgn/solidjs_base/tree/solid-tooling@0.11.0/fixtures/apps/ssr-plain)
- [translated SSR](https://github.com/everton-dgn/solidjs_base/tree/solid-tooling@0.11.0/fixtures/apps/ssr-i18n)

These are the changes we made on 2026-11-17 to copies of client-only and SSR
with the 0.8.0 packages. The translated SSR fixture has not been tried this way
yet.

1. Add a `build` script: `"scripts": { "build": "vp build" }`. The SSR copy also
   takes `"start": "vp preview"`.
2. Remove the `fonts` block from `vite.config.ts`, or point it to a real font
   file: the harness creates `src/assets/scenario.woff2` during its run. In the
   SSR copy, also remove `FontLinks` from `src/App.tsx`.
3. Add a `.gitignore` with `node_modules`, `dist`, `src/icon-collections.d.ts`
   and `src/@types/routes.d.ts`, so `vp check` skips generated files. The SSR
   copy also lists `.vercel`, `.nitro` and `.output`.
4. SSR only: create `.env` with `VITE_SITE_URL=https://example.com`. Without it,
   the build fails with `Error: Missing site origin: VITE_SITE_URL`. Keep `seo`
   in `vite.config.ts` for the first build: the robots and sitemap routes of the
   fixture import modules that only exist while it is set.
5. Delete `src/helpers/probe/`, which holds the harness tests.

Then install the packages, at the version of the tag, and build:

```bash
vp add -D @evertondgn/solid-tooling@0.11.0
vp add @evertondgn/solid-runtime@0.11.0
vp run build
```

With changes 1 to 4 and the 0.8.0 packages, `vp run build` passed in both
copies, and the SSR build wrote `.vercel/output`. The client-only copy also
passed `vp check`, before and after change 5. Its build, with Node 26.13.1 and
vp 1.6.0 on macOS:

```text
$ vp build ⊘ cache disabled
transforming...
✓ 93 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                 0.19 kB │ gzip:  0.16 kB
dist/assets/index-CrSh0w8D.js  67.84 kB │ gzip: 26.22 kB

✓ built in 429ms
```

Its whole `vite.config.ts` is the fixture's file without the `fonts` block, as
in [Why it exists](../README.md#why-it-exists). With `ssr: false`, the build
writes `dist/index.html` and one JavaScript file, with no Nitro or server
bundle.

Before you build your app on the copy, replace the harness scaffolding: the
package name, the `scenario` icon collection and `src/assets/icons/mark.svg`,
the probe `App.tsx`, the `<27` upper bound in `engines.node`, and
`@iconify-json/hugeicons` if your app does not use that collection. The SSR copy
also has the `x-scenario-env` header in `src/middleware.ts`, the scenario labels
in `env.ts`, a `src/infra/server/renderServerError/` that throws on purpose, the
example site in `src/seo-site.ts` and the example `articles`, `catalog` and
`sitemaps` routes.
