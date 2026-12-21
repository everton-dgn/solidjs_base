import { buildSitemap } from '../index.ts'

const MANY_ENTRIES = 400
const LONG_SEGMENT = 1000
const LATE_INDEX = MANY_ENTRIES - 1

describe('bounded XML assembly', () => {
  it('stops the urlset before reading a group past the budget', () => {
    const entries = Array.from({ length: MANY_ENTRIES }, (_, index) => ({
      path: `/post-${index}-${'a'.repeat(LONG_SEGMENT)}`
    }))
    Object.defineProperty(entries[LATE_INDEX], 'path', {
      get: () => {
        throw new Error('A later group was read')
      }
    })
    expect(() =>
      buildSitemap({
        entries,
        siteUrl: 'https://example.com',
        byteBudget: 100_000
      })
    ).toThrow('Sitemap exceeds byte limit')
  })
})
