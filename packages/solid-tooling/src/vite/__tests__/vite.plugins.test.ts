import assert from 'node:assert/strict'
import { it } from 'node:test'

import {
  createRoot,
  hasKey,
  optionsOf,
  readSummary,
  splitSolidCalls
} from './fixtures.ts'

it('passes the options of the Solid and routing plugins to each target', async context => {
  const root = await createRoot(context)
  const solidPlugin = { performanceTracks: false, solid: { hydratable: false } }
  const routes = {
    types: './src/generated/[routes].d.ts',
    extensions: ['ts', 'tsx'],
    codeSplitting: false
  }
  const summary = await readSummary({ options: { root, solidPlugin, routes } })
  assert.equal(summary.error, null)
  assert.deepEqual(splitSolidCalls(summary), [
    { ...solidPlugin, start: {}, ssr: true, serverFunctions: true },
    [
      { ...solidPlugin, serverFunctions: true },
      { ...solidPlugin, serverFunctions: true }
    ]
  ])
  const expected = { ...routes, httpMethods: true }
  assert.deepEqual(optionsOf({ summary, name: 'fileRoutes' }), [
    expected,
    expected,
    expected
  ])
  for (const patterns of [summary.ignored.lint, summary.ignored.fmt]) {
    assert.ok(patterns.includes('src/@types/routes.d.ts'))
    assert.equal(patterns.at(-1), 'src/generated/[[]routes[]].d.ts')
  }
})

it('keeps the plugin options in the client-only and e2e builds', async context => {
  const root = await createRoot(context)
  const summary = await readSummary({
    options: {
      root,
      ssr: false,
      securityHeaders: undefined,
      solidPlugin: { performanceTracks: false },
      routes: { types: false, extensions: ['tsx'] },
      e2e: { routes: 'e2e/routes' }
    },
    mode: 'e2e'
  })
  assert.equal(summary.error, null)
  assert.deepEqual(splitSolidCalls(summary), [
    { performanceTracks: false, ssr: false },
    [{ performanceTracks: false }, { performanceTracks: false }]
  ])
  const testRoutes = { types: false, extensions: ['tsx'], httpMethods: true }
  const calls = optionsOf({ summary, name: 'fileRoutes' })
  assert.deepEqual(
    calls.filter(value => hasKey({ value, key: 'dir' })),
    [{ dir: 'e2e/routes', extensions: ['tsx'], httpMethods: true }]
  )
  assert.deepEqual(
    calls.filter(value => !hasKey({ value, key: 'dir' })),
    [testRoutes, testRoutes]
  )
})

it('runs the icon customizer of the application after the preset', async context => {
  const root = await createRoot(context)
  const summary = await readSummary({
    options: { root },
    hasIconCustomizer: true
  })
  const icons = {
    collections: {},
    customizeIcon: {
      'aria-hidden': 'true',
      width: '24',
      'data-icon': 'icon',
      'data-hidden': 'true'
    }
  }
  assert.deepEqual(optionsOf({ summary, name: 'icons' }), [icons, icons, icons])
})

it('refuses the plugin options that the preset sets', async context => {
  const root = await createRoot(context)
  for (const [name, options] of Object.entries({
    'solidPlugin.ssr': { solidPlugin: { ssr: false } },
    'solidPlugin.start': { solidPlugin: { start: {} } },
    'solidPlugin.serverFunctions': { solidPlugin: { serverFunctions: false } },
    'solidPlugin.diagnostics': { solidPlugin: { diagnostics: false } },
    'routes.dir': { routes: { dir: 'src/pages' } }
  })) {
    const summary = await readSummary({ options: { root, ...options } })
    assert.equal(summary.error, `defineSolidApp: ${name} is set by the preset.`)
  }
})
