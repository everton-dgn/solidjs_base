import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import path from 'node:path'
import { it } from 'node:test'

import * as v from 'valibot'

import commitlint from '../index.ts'

it('extends the conventional config by its path, not by a name to find from the application', async () => {
  const [base] = v.parse(v.tuple([v.string()]), commitlint.extends)
  assert.ok(path.isAbsolute(base), base)
  await access(base)
})
