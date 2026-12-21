import { readFileSync } from 'node:fs'
import path from 'node:path'

import { message } from './cli-language.ts'
import { catalogLanguage } from './configureLocales/catalogs.ts'
import { editTemplate } from './edit-template.ts'
import type {
  Language,
  LocaleSettings,
  Profile,
  StagedContext
} from './types.ts'

type SeededLocales = { languages: LocaleSettings; defaults: LocaleSettings }
type CatalogNotice = StagedContext & { seeded: string[] }
type ReportCatalogs = { profile: Profile; seeded: string[]; language: Language }

export function seededLocales(
  profile: Profile,
  { languages, defaults }: SeededLocales
): string[] {
  if (profile.hasI18n !== false) {
    return languages.locales.filter(tag => !defaults.locales.includes(tag))
  }
  const { baseLocale } = languages
  const { language } = new Intl.Locale(baseLocale)
  return catalogLanguage(baseLocale) === language ? [] : [baseLocale]
}

export function recordSeededCatalogs({
  stage,
  write,
  profile,
  seeded
}: CatalogNotice): void {
  if (seeded.length > 0) {
    const file = 'README.md'
    const text = readFileSync(path.join(stage, file), 'utf8')
    const pattern = '## Before publishing\n\n'
    const lines = seeded.map(tag =>
      profile.hasI18n === false
        ? `- Translate the messages in \`src/constants/messages/index.ts\` to \`${tag}\`.`
        : `- Translate the seeded catalog for \`${tag}\`.`
    )
    write({
      file,
      content: editTemplate({
        file,
        text,
        pattern,
        replacement: () => `${pattern}${lines.join('\n')}\n`
      })
    })
  }
}

export function reportSeededCatalogs({
  profile,
  seeded,
  language
}: ReportCatalogs): string[] {
  const notices = seeded.map(tag =>
    message(language, { code: 'seed', values: { tag } })
  )
  if (notices.length > 0) profile.onSeededCatalogs?.(notices)
  return profile.onSeededCatalogs ? [] : notices
}
