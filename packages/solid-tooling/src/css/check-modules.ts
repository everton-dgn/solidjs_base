import process, { argv } from 'node:process'

import { checkCssModules } from './checkCssModules/index.ts'

process.exitCode = await checkCssModules(argv[2])
