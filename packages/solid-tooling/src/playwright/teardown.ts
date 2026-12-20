import { readFile } from 'node:fs/promises'
import { env } from 'node:process'
import { stripVTControlCharacters } from 'node:util'

type ServerLog = { file: string | undefined; baseUrl: string | undefined }

// Shared format of the synthetic markers in the end-to-end tests, such as
// PRIVATE_BACKEND_ and PRIVATE_MARKDOWN_. Any of them in the server log means
// an original error or header was written there.
const PRIVATE_MARKER = /PRIVATE_[A-Z0-9_]+/u

async function checkLog({ file, baseUrl }: ServerLog): Promise<void> {
  if (!file || !baseUrl) throw new Error('Server log file is not configured')
  const log = stripVTControlCharacters(await readFile(file, 'utf8'))
  // Positive control: an empty file, or the file of another process, would
  // pass the negative check without proving anything.
  const { host } = new URL(baseUrl)
  // Whole, because the port of the log can start with the expected one.
  if (!log.split(/[\s/]+/u).includes(host)) {
    throw new Error(`Server log does not show the preview startup: ${file}`)
  }
  if (PRIVATE_MARKER.test(log)) {
    throw new Error(`Server log contains a private marker: ${file}`)
  }
}

export default async function checkServerLog(): Promise<void> {
  await checkLog({ file: env.SERVER_LOG_FILE, baseUrl: env.BASE_URL_TEST })
  if (env.TEST_PUBLICATION_LOAD === 'true') {
    await checkLog({
      file: env.SERVER_LOG_SECONDARY,
      baseUrl: env.PUBLICATION_SECONDARY_URL
    })
  }
}
