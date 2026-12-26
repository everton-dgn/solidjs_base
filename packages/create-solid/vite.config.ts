import { defineConfig } from 'vite-plus'

const APP_FILES = 'node_modules/.cache/app-files.txt'

export default defineConfig({
  run: {
    tasks: {
      'prepare-build': {
        command: `node tooling/prepare-build.ts ${APP_FILES}`,
        cache: false
      },
      build: {
        command: 'node tooling/build.ts',
        dependsOn: ['prepare-build'],
        cache: {
          // WHY: automatic tracking records the files that the build reads. It
          // misses the list that Git returns, and a change in the version of a
          // bundled dependency that only the lockfile names.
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
