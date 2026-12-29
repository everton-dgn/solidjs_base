import path from 'node:path'

import { escapeGlob } from '../escape-glob.ts'
import type { SolidAppOptions } from './types.ts'

type Ignoring = { ignorePatterns?: string[] }

export const ROUTE_TYPES_FILE = 'src/@types/routes.d.ts'

// The lint and format presets ignore the default file of the generated types.
export function ignoreRouteTypes<Config extends Ignoring>(
  config: Config,
  { routes }: SolidAppOptions
): Config {
  const types = routes?.types
  if (typeof types !== 'string' || types === ROUTE_TYPES_FILE) return config
  return {
    ...config,
    ignorePatterns: [
      ...(config.ignorePatterns ?? []),
      escapeGlob(path.posix.normalize(types))
    ]
  }
}
