import { defineConfig } from 'vite-plus'

export default defineConfig({
  run: {
    tasks: {
      // WHY: a cache hit restores the files of the build and keeps any other file
      // that it finds, which would then go into the package.
      clean: {
        command: `node -e "fs.rmSync('dist', { recursive: true, force: true })"`,
        // Keeps the previous build when the one of the icons plugin fails.
        dependsOn: ['@evertondgn/vite-plugin-solid-icons#build'],
        cache: false
      },
      build: {
        command: 'vp pack',
        dependsOn: ['clean'],
        cache: {
          // WHY: an update can change only the lockfile, and automatic tracking
          // would keep the build of the previous dependency.
          input: [{ auto: true }, { pattern: 'bun.lock', base: 'workspace' }]
        }
      },
      // The tests create fixtures in temporary directories that the cache does
      // not track; every run has to execute for real. They load the icons
      // plugin from its build, and the tarball tests pack it with the tooling.
      'test-rules': {
        command:
          "node --test --test-timeout=60000 'src/__tests__/*.test.ts' 'src/!(tarball)/**/__tests__/*.test.ts'",
        dependsOn: ['build', '@evertondgn/vite-plugin-solid-icons#build'],
        cache: false
      },
      'test-tarball': {
        command:
          'node --test --test-timeout=300000 src/tarball/__tests__/tarball.test.ts',
        dependsOn: ['build', '@evertondgn/vite-plugin-solid-icons#build'],
        cache: false
      }
    }
  },
  pack: {
    entry: {
      lint: 'src/lint.ts',
      fmt: 'src/fmt.ts',
      commitlint: 'src/commitlint/index.ts',
      cli: 'src/cli/index.ts',
      'project-plugin': 'src/project-plugin.ts',
      'publication/read-llms-index':
        'src/publication/markdownPrerender/helpers/readLlmsIndex/index.ts',
      'backend-plugin': 'src/backendPolicy/plugin.ts',
      'architecture-plugin': 'src/architecturePolicy/index.ts',
      'css-filename': 'src/css/css-filename.ts',
      'css-modules-check': 'src/css/check-modules.ts',
      knip: 'src/knip/index.ts',
      stylelint: 'src/stylelint/index.ts',
      'solid-plugin': 'src/solid-plugin.ts',
      vite: 'src/vite/index.ts',
      'i18n-generate': 'src/i18n/generate.ts',
      paraglide: 'src/i18n/defineParaglideConfig/index.ts',
      'icons-generate': 'src/icons/generate.ts',
      vitest: 'src/vitest/index.ts',
      'vitest-setup/browser': 'src/vitest/setup/browser.ts',
      playwright: 'src/playwright/index.ts',
      'playwright-teardown': 'src/playwright/teardown.ts'
    },
    format: ['esm'],
    dts: { generator: 'tsgo' },
    // The application generates its Paraglide modules; the browser setup
    // imports them at test time, through the alias of the vitest preset.
    deps: { neverBundle: [/^@paraglide\//u] },
    exports: {
      customExports: exports => ({
        ...exports,
        './tsconfig.base.json': './tsconfig.base.json',
        './tsconfig.app.json': './tsconfig.app.json',
        './app-env': { types: './app-env.d.ts' },
        './virtual-modules': { types: './virtual-modules.d.ts' },
        './icon-modules': { types: './icon-modules.d.ts' },
        './lefthook.yml': './lefthook.yml'
      })
    }
  }
})
