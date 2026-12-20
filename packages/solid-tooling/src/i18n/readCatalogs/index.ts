import { glob, readFile, stat } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import type messageFormat from '@inlang/plugin-message-format'
import { checkBundle } from '@inlang/sdk'
import * as v from 'valibot'

import { CATALOGS_MAX_BYTES } from './constants.ts'

type CatalogOptions = {
  root: string
  locales: readonly string[]
  baseLocale: string
  maxBytes?: number
}

type SourceOptions = { file: string; source: string }
type ParseOptions = { file: string; content: Uint8Array }
type ValidationOptions = {
  parser: typeof messageFormat
  directory: string
  catalogs: Record<string, Catalog>
  baseLocale: string
}
type ImportResult = Awaited<
  ReturnType<NonNullable<typeof messageFormat.importFiles>>
>
type Catalog = Record<string, v.InferOutput<typeof MessageSchema>>
type ClaimOptions = {
  keys: Iterable<string>
  directory: string
  owners: Map<string, string>
}
type CatalogFileOptions = { root: string; file: string }
type BudgetOptions = { bytes: number; maxBytes: number; file: string }

// Discovery and the watcher match the same files: aggregates in .paraglide/
// and output in paraglide/ are never catalogs.
const CATALOG_GLOB = 'src/**/i18n/*.json'
const CATALOG_EXCLUDES = ['src/tests/**', 'src/**/__tests__/**']
const CATALOG_PATH = /^src\/(?:[^/]+\/)*i18n\/[^/]+\.json$/u
const EXCLUDED_PATH = /^src\/tests\/|\/__tests__\//u
// WHY: a decoder that replaces invalid bytes would publish a message with
// U+FFFD in place of the text.
const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
const ParserModuleSchema = v.object({
  default: v.custom<typeof messageFormat>(
    value =>
      value !== null &&
      typeof value === 'object' &&
      'importFiles' in value &&
      typeof value.importFiles === 'function',
    'Message format parser unavailable'
  )
})

function claimMessages({ keys, directory, owners }: ClaimOptions): void {
  for (const key of keys) {
    const owner = owners.get(key)
    if (owner) {
      throw new Error(
        `[i18n] Duplicate message "${key}" in ${directory} and ${owner}`
      )
    }
    owners.set(key, directory)
  }
}

function assertBudget({ bytes, maxBytes, file }: BudgetOptions): void {
  if (bytes <= maxBytes) return
  throw new Error(
    `[i18n] Catalogs exceed the ${maxBytes} byte budget at ${file}. Raise CATALOGS_MAX_BYTES only after measuring the build memory.`
  )
}

const TextSchema = v.string()
const StringsSchema = v.array(v.string())
const VariantsSchema = v.pipe(v.record(v.string(), TextSchema), v.minEntries(1))
const ComplexSchema = v.strictObject({
  declarations: v.optional(StringsSchema),
  selectors: v.optional(StringsSchema),
  match: VariantsSchema
})
const MessageSchema = v.union([
  TextSchema,
  v.pipe(v.array(ComplexSchema), v.length(1))
])
const MessageIdSchema = v.pipe(
  v.string(),
  v.regex(/^[a-z][a-zA-Z0-9]*_[a-zA-Z0-9_]+$/u)
)
const CatalogSchema = v.pipe(
  v.record(MessageIdSchema, MessageSchema),
  v.minEntries(1, 'Empty catalog')
)

// JSON.parse silently accepts repeated properties. Consume complete string
// tokens, including escapes, before looking for a colon.
function assertUniqueProperties({ file, source }: SourceOptions): void {
  const scopes: Set<string>[] = []
  const tokens = source.match(/"(?:\\.|[^"\\])*"|[{}:[\],]/gu) ?? []
  for (const [index, token] of tokens.entries()) {
    if (token === '{') scopes.push(new Set())
    else if (token === '}') scopes.pop()
    else if (token.startsWith('"') && tokens[index + 1] === ':') {
      const key = v.parse(v.string(), JSON.parse(token))
      const scope = scopes.at(-1)
      if (scope?.has(key)) {
        throw new Error(`[i18n] ${file}: duplicate key "${key}"`)
      }
      scope?.add(key)
    }
  }
}

function parseCatalog({ file, content }: ParseOptions): Catalog {
  try {
    const source = UTF8.decode(content)
    const json: unknown = JSON.parse(source)
    assertUniqueProperties({ file, source })
    return v.parse(CatalogSchema, json)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`[i18n] Invalid catalog ${file}: ${detail}`, {
      cause: error
    })
  }
}

async function validateMessages({
  parser,
  directory,
  catalogs,
  baseLocale
}: ValidationOptions): Promise<void> {
  if (!parser.importFiles) {
    throw new Error('Message format parser unavailable')
  }
  const locales = Object.keys(catalogs)
  let parsed: ImportResult
  try {
    parsed = await parser.importFiles({
      files: Object.entries(catalogs).map(([locale, catalog]) => ({
        locale,
        content: new TextEncoder().encode(JSON.stringify(catalog))
      })),
      settings: { baseLocale, locales, modules: [] }
    })
  } catch (error) {
    throw new Error(`[i18n] Invalid message syntax in ${directory}`, {
      cause: error
    })
  }
  const messagesByBundle = Map.groupBy(
    parsed.messages,
    message => message.bundleId
  )
  const variantsByBundle = Map.groupBy(
    parsed.variants,
    variant => variant.messageBundleId
  )
  for (const bundle of parsed.bundles) {
    if (!bundle.id) throw new Error(`[i18n] Message without ID in ${directory}`)
    // The parser returns separate tables; the SDK takes messages with their variants.
    const messages = (messagesByBundle.get(bundle.id) ?? []).map(message => ({
      locale: message.locale,
      id: message.locale,
      selectors: message.selectors ?? [],
      variants: (variantsByBundle.get(bundle.id) ?? [])
        .filter(variant => variant.messageLocale === message.locale)
        .map((variant, index) => ({
          id: String(index),
          matches: variant.matches ?? [],
          pattern: variant.pattern ?? []
        }))
    }))
    const diagnostics = checkBundle({
      bundle: {
        id: bundle.id,
        declarations: bundle.declarations ?? [],
        messages
      },
      locales,
      referenceLocale: baseLocale
    })
    if (diagnostics.length > 0) {
      throw new Error(
        diagnostics
          .map(
            diagnostic =>
              `[i18n] ${directory}/${diagnostic.locale}.json: ${diagnostic.checkId}: ${diagnostic.message}`
          )
          .join('\n')
      )
    }
  }
}

export async function readCatalogs({
  root,
  locales,
  baseLocale,
  maxBytes = CATALOGS_MAX_BYTES
}: CatalogOptions): Promise<Record<string, Catalog>> {
  if (
    !locales.includes(baseLocale) ||
    new Set(locales).size !== locales.length
  ) {
    throw new Error('[i18n] Invalid locale configuration')
  }
  const discovered: string[] = []
  for await (const file of glob(CATALOG_GLOB, {
    cwd: root,
    exclude: CATALOG_EXCLUDES
  })) {
    discovered.push(file)
  }
  const files = discovered.toSorted()
  if (files.length === 0) throw new Error('[i18n] No colocated catalogs found')
  const filesByDirectory = Map.groupBy(files, file => path.dirname(file))
  const catalogs: Record<string, Catalog> = Object.fromEntries(
    locales.map(locale => [locale, {}])
  )
  const owners = new Map<string, string>()
  let totalBytes = 0
  // The application owns this plugin and references it from its Inlang settings.
  // Resolve there so isolated installations do not need another package peer.
  const resolveFromApp = createRequire(path.join(root, 'package.json'))
  const loaded: unknown = await import(
    pathToFileURL(resolveFromApp.resolve('@inlang/plugin-message-format')).href
  )
  const parserModule = v.parse(ParserModuleSchema, loaded)

  for (const [directory, entries] of filesByDirectory) {
    const present = entries.map(file => path.basename(file, '.json'))
    const missing = locales.filter(locale => !present.includes(locale))
    const extra = present.filter(locale => !locales.includes(locale))
    if (missing.length > 0 || extra.length > 0) {
      throw new Error(
        `[i18n] ${directory}: missing locales [${missing.join(', ')}], unexpected [${extra.join(', ')}]`
      )
    }
    const current: Record<string, Catalog> = {}
    for (const locale of [
      baseLocale,
      ...locales.filter(item => item !== baseLocale)
    ]) {
      const file = path.join(directory, `${locale}.json`)
      const location = path.join(root, file)
      const { size } = await stat(location)
      assertBudget({ bytes: totalBytes + size, maxBytes, file })
      const content = await readFile(location)
      totalBytes += content.byteLength
      // The file can grow between stat and read.
      assertBudget({ bytes: totalBytes, maxBytes, file })
      const catalog = parseCatalog({ file, content })
      current[locale] = catalog
      Object.assign(catalogs[locale] ?? {}, catalog)
    }
    await validateMessages({
      directory,
      catalogs: current,
      baseLocale,
      parser: parserModule.default
    })
    claimMessages({
      keys: Object.keys(current[baseLocale] ?? {}),
      directory,
      owners
    })
  }
  return catalogs
}

export function isCatalogFile({ root, file }: CatalogFileOptions): boolean {
  const relative = path.relative(root, file).split(path.sep).join('/')
  return CATALOG_PATH.test(relative) && !EXCLUDED_PATH.test(relative)
}

export function canContainCatalogs({
  root,
  file
}: CatalogFileOptions): boolean {
  const relative = `${path.relative(root, file).split(path.sep).join('/')}/`
  return relative.startsWith('src/') && !EXCLUDED_PATH.test(relative)
}
