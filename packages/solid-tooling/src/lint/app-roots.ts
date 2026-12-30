import path from 'node:path'

type Settings = Readonly<Record<string, unknown>>
type LintedFile = { cwd: string; filename: string; settings: Settings }
type AppFile = { root: string; file: string }
type AppSettings = { 'solid-tooling': { appRoots: string[] } }

function relativePath({ root, file }: AppFile): string {
  return path.relative(root, file).split(path.sep).join('/')
}

function readAppRoots(settings: Settings): string[] {
  const own = settings['solid-tooling']
  if (own === null || typeof own !== 'object' || !('appRoots' in own)) return []
  return Array.isArray(own.appRoots)
    ? own.appRoots.filter(root => typeof root === 'string')
    : []
}

// A relative path is absolute on Windows when the two folders are on different
// drives.
export function isInsideRoot(relative: string): boolean {
  return !/^\.\.(?:\/|$)/u.test(relative) && !path.isAbsolute(relative)
}

export function appSettings(appRoots: string[]): AppSettings {
  return { 'solid-tooling': { appRoots } }
}

// The rules describe paths from the folder of an application, such as src/ and
// src/routes/. Without the setting, that folder is the one where lint runs.
export function locateAppFile({
  cwd,
  filename,
  settings
}: LintedFile): AppFile {
  const root =
    readAppRoots(settings)
      .filter(candidate =>
        isInsideRoot(relativePath({ root: candidate, file: filename }))
      )
      .toSorted((a, b) => b.length - a.length)
      .at(0) ?? cwd
  return { root, file: relativePath({ root, file: filename }) }
}
