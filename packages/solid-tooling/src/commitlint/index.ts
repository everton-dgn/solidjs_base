import { fileURLToPath } from 'node:url'

type CommitlintConfig = Readonly<Record<string, unknown>>

const WARNING = 1
const ERROR = 2
const MAX_LINE_LENGTH = 100

const commitlint: CommitlintConfig = {
  // WHY: commitlint looks for a name, and for the parser that the config names,
  // from the application, where an installation without hoisting does not put the
  // dependencies of this package. From a path it finds both here.
  extends: [
    fileURLToPath(import.meta.resolve('@commitlint/config-conventional'))
  ],
  rules: {
    'body-max-line-length': [WARNING, 'always', MAX_LINE_LENGTH],
    'footer-leading-blank': [ERROR, 'always'],
    'footer-max-line-length': [WARNING, 'always', MAX_LINE_LENGTH]
  }
}

export default commitlint
