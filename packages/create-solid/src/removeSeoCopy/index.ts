import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { parse, record, string } from 'valibot'

import { readLocaleSettings } from '../configureLocales/catalogs.ts'
import { editCatalog } from '../edit-template.ts'
import { removeSeoConventions } from '../removeSeoConventions/index.ts'
import { removeSeoGuideCopy } from '../removeSeoGuideCopy/index.ts'

const indent = 2
export function removeSeoCopy(stage: string): void {
  for (const locale of readLocaleSettings(stage).locales) {
    for (const page of ['about', 'contact', 'privacy', '[...404]']) {
      const file = path.join(
        stage,
        'src/routes/(base)',
        page,
        'i18n',
        `${locale}.json`
      )
      const data = parse(
        record(string(), string()),
        JSON.parse(readFileSync(file, 'utf8'))
      )
      const prefix = page === '[...404]' ? 'notFound' : page
      editCatalog({ file, catalog: data, key: `${prefix}_description` })
      if (Object.keys(data).length === 0) {
        rmSync(file)
        continue
      }
      writeFileSync(file, `${JSON.stringify(data, null, indent)}\n`)
    }
  }
  const agents = path.join(stage, 'AGENTS.md')
  writeFileSync(agents, removeSeoConventions(readFileSync(agents, 'utf8')))
  removeSeoGuideCopy(stage)
}
