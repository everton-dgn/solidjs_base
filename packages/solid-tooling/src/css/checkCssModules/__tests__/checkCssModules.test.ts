import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { execPath } from 'node:process'
import { it, type TestContext } from 'node:test'
import { promisify } from 'node:util'

import { createAppFixture } from '../../../testing/createAppFixture/index.ts'

const SCRIPT = path.resolve(
  import.meta.dirname,
  '../../../../dist/css-modules-check.mjs'
)
const CONFIG_DIR = `\${configDir}`
const COMPILER_OPTIONS = {
  module: 'esnext',
  moduleResolution: 'bundler',
  strict: true,
  types: []
}
const TSCONFIG = JSON.stringify({
  compilerOptions: COMPILER_OPTIONS,
  include: ['src']
})
// Vite declares every CSS Module with any class name, so a wrong name passes
// the type check of the lint.
const VITE_DECLARATION = `declare module '*.module.css' {
  const classes: { readonly [key: string]: string }
  export default classes
}
`
const exec = promisify(execFile)

// The check-project task runs the packaged script with the root.
function check(root: string, cwd?: string) {
  return exec(execPath, [SCRIPT, root], { cwd })
}

function createApp(context: TestContext, files: Record<string, string>) {
  return createAppFixture({
    context,
    files: {
      'tsconfig.json': TSCONFIG,
      'src/vite.d.ts': VITE_DECLARATION,
      'src/styles.module.css': '.dot { &:hover { color: red; } }\n',
      ...files
    }
  })
}

function component(name: string): string {
  return `import S from './styles.module.css'\n\nexport const dot: string = S.${name}\n`
}

it('accepts a class that the CSS Module declares', async context => {
  const root = await createApp(context, { 'src/index.ts': component('dot') })

  const { stdout } = await check(root)

  assert.equal(stdout, '')
})

it('reports a class that the CSS Module does not declare', async context => {
  const root = await createApp(context, { 'src/index.ts': component('dott') })

  await assert.rejects(check(root), {
    code: 2,
    stdout: /src\/index\.ts\(3,30\): error TS2551: Property 'dott' /u
  })
})

it('reads the files that the tsconfig of the application includes', async context => {
  const root = await createApp(context, {
    'src/index.ts': component('dot'),
    'drafts/index.ts': "import S from '../src/styles.module.css'\nS.dott\n"
  })

  const { stdout } = await check(root)

  assert.equal(stdout, '')
})

it('says that it skips a tsconfig that only has references', async context => {
  const root = await createApp(context, {
    'tsconfig.json': JSON.stringify({
      files: [],
      references: [{ path: './tsconfig.app.json' }]
    }),
    'src/index.ts': component('dott')
  })

  const { stdout } = await check(root)

  assert.match(stdout, /were not checked: tsconfig\.json has no files/u)
})

it('reads the paths that the tsconfig writes from its own folder', async context => {
  const root = await createApp(context, {
    'tsconfig.json': JSON.stringify({
      compilerOptions: {
        ...COMPILER_OPTIONS,
        rootDir: `${CONFIG_DIR}/src`,
        paths: { '@/*': [`${CONFIG_DIR}/src/*`] }
      },
      include: ['src']
    }),
    'src/index.ts': component('dott').replace('./styles', '@/styles')
  })

  await assert.rejects(check(root), {
    code: 2,
    stdout: /^[^\n]*src\/index\.ts\(3,30\): error TS2551: [^\n]*\n$/u
  })
})

it('reads the declarations of a referenced project, not its source', async context => {
  const root = await createApp(context, {
    'tsconfig.json': JSON.stringify({
      compilerOptions: COMPILER_OPTIONS,
      include: ['src'],
      references: [{ path: './lib' }]
    }),
    'lib/tsconfig.json': JSON.stringify({
      compilerOptions: {
        ...COMPILER_OPTIONS,
        strict: false,
        composite: true,
        rootDir: 'src',
        outDir: 'dist'
      },
      include: ['src']
    }),
    'lib/src/index.ts': 'export const same = value => value\n',
    'lib/dist/index.d.ts': 'export declare const same: (value: any) => any;\n',
    'src/index.ts': "export { same } from '../lib/src/index'\n"
  })

  const { stdout } = await check(root)

  assert.equal(stdout, '')
})

it('takes a root relative to the current folder', async context => {
  const root = await createApp(context, { 'src/index.ts': component('dot') })

  const { stdout } = await check(path.basename(root), path.dirname(root))

  assert.equal(stdout, '')
})

it('leaves the build info of an incremental application alone', async context => {
  const root = await createApp(context, {
    'tsconfig.json': JSON.stringify({
      compilerOptions: {
        ...COMPILER_OPTIONS,
        composite: true,
        tsBuildInfoFile: './app.tsbuildinfo'
      },
      include: ['src']
    }),
    'app.tsbuildinfo': 'written by the application',
    'src/index.ts': component('dot')
  })

  await check(root)

  assert.equal(
    await readFile(path.join(root, 'app.tsbuildinfo'), 'utf8'),
    'written by the application'
  )
})

it('refuses a command without the root', async () => {
  await assert.rejects(exec(execPath, [SCRIPT]), {
    stderr: /css-modules-check takes the root of the application/u
  })
})
