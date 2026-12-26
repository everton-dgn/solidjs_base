import { defineConfig } from 'vite-plus'

const APP = 'apps/boilerplate'
// The commands of the application write these paths, and Git ignores them.
const GENERATED = [
  '{node_modules,dist,dist-ssr,coverage,paraglide}/**',
  '{playwright-report,test-results}/**',
  '{.nitro,.output,.vercel,.tsbuild,.vitest,.paraglide}/**',
  'project.inlang/{cache/**,.gitignore}',
  '{solid-env,src/icon-collections}.d.ts'
]

export default defineConfig({
  run: {
    tasks: {
      build: {
        command: 'node tooling/build.ts',
        cache: {
          // WHY: the template comes from `git ls-files`. Automatic tracking
          // records the files that the build read, so without this pattern a
          // file added to the application would restore the old template.
          input: [
            { auto: true },
            { pattern: `${APP}/**`, base: 'workspace' },
            ...GENERATED.map(pattern => ({
              pattern: `!${APP}/${pattern}`,
              base: 'workspace' as const
            }))
          ]
        }
      }
    }
  }
})
