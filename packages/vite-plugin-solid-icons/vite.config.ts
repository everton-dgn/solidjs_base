import { defineConfig } from 'vite-plus'

export default defineConfig({
  run: {
    tasks: {
      // WHY: a cache hit restores the files of the build and keeps any other file
      // that it finds, which would then go into the package.
      clean: {
        command: `node -e "fs.rmSync('dist', { recursive: true, force: true })"`,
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
      // The tests build applications in temporary directories that the cache
      // does not track; every run has to execute for real.
      'test-plugin': {
        command:
          "node --test --test-concurrency=3 --test-timeout=180000 'src/__tests__/*.test.ts' 'src/!(tarball)/**/__tests__/*.test.ts'",
        cache: false
      },
      'test-tarball': {
        command:
          'node --test --test-timeout=120000 src/tarball/__tests__/tarball.test.ts',
        dependsOn: ['build'],
        cache: false
      }
    }
  },
  pack: {
    // The types entry lets the declarations of an application import the
    // component type without the types of Vite.
    entry: { index: 'src/index.ts', types: 'src/types.ts' },
    format: ['esm'],
    dts: { generator: 'tsgo' },
    exports: {
      customExports: exports => ({
        ...exports,
        './icon-modules': { types: './icon-modules.d.ts' }
      })
    }
  }
})
