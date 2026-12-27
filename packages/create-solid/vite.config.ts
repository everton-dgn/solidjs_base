import { defineConfig } from 'vite-plus'

const APP_FILES = 'node_modules/.cache/app-files.json'

export default defineConfig({
  run: {
    tasks: {
      'prepare-build': {
        command: `node tooling/prepare-build.ts ../../apps/boilerplate ${APP_FILES}`,
        // Keeps the previous build when the one of the tooling fails.
        dependsOn: ['@evertondgn/solid-tooling#build'],
        cache: false
      },
      build: {
        command: 'node tooling/build.ts',
        dependsOn: ['prepare-build'],
        cache: {
          // WHY: automatic tracking records the content of the files that the
          // build reads. It misses the list that Git returns, the type and mode
          // of each file, and a new version of a bundled dependency that only
          // the lockfile names.
          input: [
            { auto: true },
            APP_FILES,
            { pattern: 'bun.lock', base: 'workspace' }
          ]
        }
      }
    }
  }
})
