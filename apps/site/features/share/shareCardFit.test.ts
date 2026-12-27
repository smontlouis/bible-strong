import { describe, expect, it } from 'vitest'
import { fitEntityTitle } from './shareCardFit'

const BESIDE = { width: 536, height: 290 }

describe('Name beside a picture', () => {
  it('stands on one line, large, when it is short', () => {
    expect(fitEntityTitle('Noé', BESIDE)).toBe(112)
  })

  it('always holds its longest word', () => {
    for (const title of ['Les commencements', 'The Ten Commandments', 'Nebuchadnezzar']) {
      const longest = Math.max(...title.split(' ').map(({ length }) => length))
      expect(fitEntityTitle(title, BESIDE) * 0.62 * longest).toBeLessThanOrEqual(BESIDE.width)
    }
  })

  it('steps down until a long title leaves the rest its place', () => {
    const title = 'Quatre lépreux apportent la bonne nouvelle'
    const alone = fitEntityTitle(title, BESIDE)
    const withExcerpt = fitEntityTitle(title, { ...BESIDE, height: 180 })
    expect(alone).toBeLessThan(72)
    expect(withExcerpt).toBeLessThan(alone)
    expect(withExcerpt).toBeGreaterThanOrEqual(40)
  })
})
