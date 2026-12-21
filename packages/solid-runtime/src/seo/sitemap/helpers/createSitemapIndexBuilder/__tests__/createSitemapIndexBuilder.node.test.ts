import { createSitemapIndexBuilder } from '../index.ts'

const MANY_ENTRIES = 400
const LONG_SEGMENT = 1000
const LATE_INDEX = MANY_ENTRIES - 1

describe('incremental index construction', () => {
  const BYTE_BUDGET = 20_000

  it('stops the index before reading a descriptor past the budget', () => {
    const locations = Array.from(
      { length: MANY_ENTRIES },
      (_, index) => `https://example.com/${index}-${'a'.repeat(LONG_SEGMENT)}`
    )
    Object.defineProperty(locations, LATE_INDEX, {
      get: () => {
        throw new Error('A later descriptor was read')
      }
    })
    const builder = createSitemapIndexBuilder(BYTE_BUDGET)
    expect(() => {
      for (const location of locations) builder.add(location)
    }).toThrow('Index exceeds byte limit')
  })
})
