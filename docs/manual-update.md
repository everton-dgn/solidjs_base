# Update the packages by hand

`vp run update-base` does these steps in an application whose installed tooling
has the command ([Update the packages](../README.md#update-the-packages)). Use
this page when the application is on 0.11.0 or earlier, uses only the icons
plugin, declares the versions in a `catalog:` or sits in a monorepo.

1. Read the versions that the new release was tested with:

   ```bash
   npm view @evertondgn/solid-tooling version engines peerDependencies solidBase
   npm view @evertondgn/solid-runtime peerDependencies
   ```

   Both packages pin exact peers, and `solidBase` has the overrides. Releases up
   to 0.11.0 do not have that field: compare your overrides with the
   `package.json` of the closest fixture at the tag of the version, such as
   [client-only at `solid-tooling@0.11.0`](https://github.com/everton-dgn/solidjs_base/blob/solid-tooling@0.11.0/fixtures/apps/client-only/package.json).

2. When the release needs a newer Node, raise `engines.node` and
   `devEngines.runtime.version` in `package.json`, the `.node-version` file when
   there is one, and the version that your CI and your server use. `vp`
   downloads the version that the application declares.

3. Edit `package.json` with those versions, for the names it already declares:
   - `@evertondgn/solid-tooling`, `@evertondgn/solid-runtime` and
     `@evertondgn/vite-plugin-solid-icons`, which share one version;
   - `solid-js`, `@solidjs/web`, `@solidjs/router` and `vite-plus`, from the
     peers;
   - `@solidjs/diagnostics`, at the version of `@solidjs/web`;
   - `@inlang/paraglide-js`, from the peers, and
     `@inlang/plugin-message-format`, from `solidBase.dependencies`, when the
     application has translations;
   - `@playwright/test`, `playwright`, `lefthook` and `filesystem-routing`, at
     the versions of `npm view @evertondgn/solid-tooling dependencies`, so the
     application and the tooling share one copy;
   - the overrides of `vite`, `vitest`, `@solidjs/signals` and
     `@solidjs/compiler`. With pnpm, they are in `pnpm-workspace.yaml`;
   - `vite`, when it is also a dependency, with the same value as its override.
     npm refuses to install when the two differ.

   With only the icons plugin, take `vite-plus` and `@solidjs/web` from
   `npm view @evertondgn/vite-plugin-solid-icons peerDependencies`.

4. Install. npm compares each new exact peer with the version still installed
   and stops with `ERESOLVE`, so it needs a first run that installs the new
   versions without that comparison:

   ```bash
   # Only with npm
   vp install --no-frozen-lockfile -- --legacy-peer-deps
   # With every package manager
   vp install --no-frozen-lockfile
   ```

5. When the version of Playwright changed, download its Chromium, which the
   boilerplate does with `vp run test:browser:install`.

6. In an application that uses the preset, run `vp run agents` and
   `vp run doctor`, which compares the installed versions and names the file to
   fix. An application with the tooling and without the preset has the same
   command outside the tasks:
   `node --input-type=module -e "import '@evertondgn/solid-tooling/cli'" -- solid-tooling doctor --root .`.

In a monorepo, the overrides of the root apply to every application of the
workspace, so raise all of them together.

The [release notes](https://github.com/everton-dgn/solidjs_base/releases) list
the breaking changes, such as a new Node version. Do not use `vp update -L` for
`solid-js`: the newest Solid release can be newer than the one the packages were
tested with.
