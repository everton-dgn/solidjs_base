import path from 'node:path'

import * as v from 'valibot'
import { defineRule, type ESTree } from 'vite-plus/lint/plugins'

import { locateAppFile } from '../lint/app-roots.ts'
import {
  readStaticSpecifier,
  resolveProjectPath
} from '../lint/import-specifier.ts'
import { NAME_CASES, type FileCase } from './name-cases.ts'

type CssImportNode =
  | ESTree.ImportDeclaration
  | ESTree.ExportNamedDeclaration
  | ESTree.ExportAllDeclaration
  | ESTree.ImportExpression

const optionsSchema = v.object({
  themeFolder: v.optional(v.string()),
  themeFileCase: v.optional(v.picklist(['camelCase', 'kebab-case']))
})

const FILE_NAMES: Record<FileCase, string> = {
  camelCase: 'camelCaseName.css',
  'kebab-case': 'kebab-case-name.css'
}

export type CssFilenameOptions = {
  // The folder of the global CSS, relative to the application.
  themeFolder?: string
  themeFileCase?: FileCase
}

export function cssFilenameError(
  file: string,
  {
    themeFolder = 'src/theme',
    themeFileCase = 'camelCase'
  }: CssFilenameOptions = {}
): string | undefined {
  const normalized = file.split('\\').join('/')
  const basename = path.posix.basename(normalized)
  const folder = path.posix.join(themeFolder, '/')
  if (normalized.startsWith(folder)) {
    const name = new RegExp(`^${NAME_CASES[themeFileCase].pattern}$`, 'u')
    return name.test(basename.slice(0, -'.css'.length))
      ? undefined
      : `Use ${FILE_NAMES[themeFileCase]} inside ${folder}.`
  }
  return basename === 'styles.module.css'
    ? undefined
    : `Use styles.module.css outside ${folder}, including in routes.`
}

export const cssFilename = defineRule({
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: {
          themeFolder: { type: 'string' },
          themeFileCase: { enum: ['camelCase', 'kebab-case'] }
        },
        additionalProperties: false
      }
    ]
  },
  create(context) {
    const options = v.parse(optionsSchema, context.options[0] ?? {})
    const { root } = locateAppFile(context)

    function check(node: CssImportNode): void {
      const specifier = readStaticSpecifier(node)
      if (specifier === undefined) return
      const relative = resolveProjectPath({
        specifier,
        filename: context.filename,
        root
      })
      if (!relative.startsWith('src/') || !relative.endsWith('.css')) return
      const message = cssFilenameError(relative, options)
      if (message) context.report({ node, message })
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check
    }
  }
})
