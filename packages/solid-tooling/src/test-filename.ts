import path from 'node:path'

import { defineRule } from 'vite-plus/lint/plugins'

// Suites without a colocated module declare their own subjects explicitly.
const subjects: Record<string, readonly string[]> = {
  'tooling/__tests__': [
    'lint',
    'patched-dependencies',
    'playwright',
    'test-filename'
  ],
  'src/__tests__': ['App', 'PageFileSystemRouter'],
  'src/constants/__tests__': ['cache'],
  'src/tests/pages/Home': ['Home'],
  'src/tests/pages/Hydration': ['Hydration'],
  'src/tests/pages/NotFound': ['NotFound'],
  'src/tests/pages/BackendError': ['BackendError'],
  'src/tests/pages/FragmentCss': ['FragmentCss'],
  'src/tests/pages/LateRedirect': ['LateRedirect'],
  'src/tests/pages/OutsideError': ['OutsideError'],
  'src/tests/pages/OutdatedPage': ['OutdatedPage'],
  'src/tests/pages/SeoIndexes': ['SeoIndexes'],
  'src/tests/pages/AgentReadiness': ['AgentReadiness'],
  'src/tests/pages/BuildOutput': ['BuildOutput'],
  'src/tests/pages/I18n': ['I18n'],
  'src/tests/pages/Markdown': ['Markdown'],
  'src/tests/pages/PublicationLoad': ['PublicationLoad'],
  'src/tests/pages/UiKit': ['UiKit'],
  'src/tests/pages/StructuredData': ['StructuredData'],
  'tooling/css/__tests__': ['cssPolicy'],
  'tooling/release/__tests__': ['automatic-release', 'versioning']
}

const DOTTED_SUBJECT = 'subject'

type E2eFile = { directory: string; normalized: string }

type DottedSubjectOptions = {
  expected: readonly string[] | undefined
  basename: string
}

function expectedSubjects(directory: string): readonly string[] | undefined {
  const declared = subjects[directory]
  if (declared || path.posix.basename(directory) !== '__tests__') {
    return declared
  }
  return [path.posix.basename(path.posix.dirname(directory))]
}

// Route folders such as llms.txt have a dot in the name; the whole subject is
// taken out of the pattern before the qualifiers are read.
function dottedSubject({
  expected,
  basename
}: DottedSubjectOptions): string | undefined {
  return expected?.find(
    name => name.includes('.') && basename.startsWith(`${name}.`)
  )
}

function isPagesFolder(directory: string): boolean {
  return (
    directory === 'src/tests/pages' || directory.startsWith('src/tests/pages/')
  )
}

function isTestSupportModule(file: string): boolean {
  return (
    !file.startsWith('src/tests/pages/') &&
    /\/__tests__\/(?:fixtures|types|constants)\.ts$/u.test(file)
  )
}

function e2eError({ directory, normalized }: E2eFile): string | undefined {
  if (normalized.endsWith('.tsx')) {
    return 'End an e2e test in .e2e.test.ts: Playwright does not collect a .tsx file.'
  }
  if (!isPagesFolder(directory) || !subjects[directory]) {
    return 'Place e2e tests in src/tests/pages/<Page>/. The accepted pages are listed in @evertondgn/solid-tooling; for another page, turn off project/test-filename for its folder in lint.overrides.'
  }
  return undefined
}

export function testFilenameError(file: string): string | undefined {
  const normalized = path.posix.normalize(file.replaceAll('\\', '/'))
  if (!/^(?:src|tooling)\//u.test(normalized)) return undefined
  const basename = path.posix.basename(normalized)
  const directory = path.posix.dirname(normalized)
  const isInPages = isPagesFolder(directory)
  const isInTests = directory.split('/').includes('__tests__') || isInPages
  if (isTestSupportModule(normalized)) return undefined
  if (!/\.(?:test|spec|test-d)\.[cm]?[jt]sx?$/u.test(basename) && !isInTests) {
    return undefined
  }
  const expected = expectedSubjects(directory)
  const dotted = dottedSubject({ expected, basename })
  const candidate = dotted
    ? `${DOTTED_SUBJECT}${basename.slice(dotted.length)}`
    : basename
  const isTooling = normalized.startsWith('tooling/')
  const match = isTooling
    ? /^(?<subject>[^.]+)(?<qualifiers>(?:\.[a-z][a-zA-Z0-9]*)*)\.test\.ts$/u.exec(
        candidate
      )
    : /^(?<subject>[^.]+)(?<qualifiers>(?:\.[a-z][a-zA-Z0-9]*)*)(?:\.(?<environment>node|dom|browser|e2e)\.test|\.test-d)\.tsx?$/u.exec(
        candidate
      )
  if (!match?.groups) {
    return 'In src/, name the test Name[.qualifier].<node|dom|browser>.test.ts(x), Name[.qualifier].e2e.test.ts for a page, or Name[.qualifier].test-d.ts(x) for a type test. In tooling/, use Name[.qualifier].test.ts.'
  }
  const { environment } = match.groups
  const subject = dotted ?? match.groups.subject
  if (isInPages && environment !== 'e2e') {
    return 'Page tests must use the e2e environment.'
  }
  if (environment === 'e2e') {
    const error = e2eError({ directory, normalized })
    if (error) return error
  }
  if (!expected) {
    return 'Place the test in a __tests__ folder inside the module folder, as in Button/__tests__/Button.dom.test.tsx. For a test folder without a module, turn off project/test-filename for its files in lint.overrides.'
  }
  if (!subject || !expected.includes(subject)) {
    return `Use the exact name of the subject under test: ${expected.join(', ')}. Qualifiers use a dot and camelCase.`
  }
  return undefined
}

export const testFilename = defineRule({
  meta: { type: 'problem', schema: [] },
  create(context) {
    return {
      Program(node): void {
        const relative = path.relative(context.cwd, context.filename)
        const message = testFilenameError(relative)
        if (message) context.report({ node, message })
      }
    }
  }
})
