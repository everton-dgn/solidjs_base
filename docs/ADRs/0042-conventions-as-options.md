# 0042. Presets take the conventions of an application as options

- Status: Accepted
- Date: 2026-12-29

## Context

The presets of the tooling package fixed the conventions of the boilerplate: one
application per repository, camelCase classes, a theme in `src/theme/`, route
types in `src/@types/routes.d.ts` and the options of the Solid, routing and
icons plugins. An existing application that differs in one of them had to rename
its files, copy the preset or leave it out.

A trial on an existing monorepo with two applications showed the cost. The lint
rules that read the application folder did nothing when the lint ran from the
repository root. The CSS policy reported 9 errors in the smaller application,
all from its conventions, and 6,555 in the larger one, of which 2,754 came from
its conventions.

The options were:

- Keeping the presets fixed, with a copy in each application that differs.
- Letting an application replace the generated config with its own object.
- Taking each convention as an option, with the current value as its default.

## Decision

- A convention that an application can already have becomes an option of the
  preset that reads it: `defineLintConfig({ root, apps })`, the `subjects` of
  `project/test-filename`, the second argument of `checkCss` and
  `defineStylelintConfig`, and `solidPlugin`, `routes` and `customizeIcon` of
  `defineSolidApp`.
- The default is the value of the boilerplate. An application without options
  gets the same result as before.
- An option names a convention. It does not turn off a policy: raw colors and
  sizes stay errors, `src/routes/` stays the folder of the pages, and the
  options of a plugin that the preset sets stay out of reach.
- `defineSolidApp` stops with the name of an option it refuses.

## Consequences

- An application of a monorepo runs one lint from the root, and the rules read
  the folder of the application of each file.
- Each option is part of the public contract, so removing one is a breaking
  change.
- Some combinations need care in the application. With
  `routes.codeSplitting: false`, a route file that reads the router while its
  module loads finds it undefined, which
  [Application config](../../packages/solid-tooling/docs/app-config.md#options-of-the-plugins)
  describes.
- An application with raw values in its CSS still has to move them to tokens
  before it adopts the CSS policy.
