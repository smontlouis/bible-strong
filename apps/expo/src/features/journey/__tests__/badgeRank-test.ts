import { badgeRank, LEVELS, STEP_THRESHOLDS } from '../steps'

describe('badgeRank', () => {
  it('climbs bronze, silver then gold, three chevrons each, the laurel on the ninth level', () => {
    const ranks = Array.from({ length: LEVELS }, (_, index) => {
      const { metal, pip, laurel } = badgeRank(index)
      return `${metal} ${pip}${laurel ? ' laurel' : ''}`
    })
    expect(ranks).toEqual([
      'bronze 1',
      'bronze 2',
      'bronze 3',
      'silver 1',
      'silver 2',
      'silver 3',
      'gold 1',
      'gold 2',
      'gold 3 laurel',
    ])
  })

  it('gives every family nine rising thresholds', () => {
    for (const thresholds of Object.values(STEP_THRESHOLDS)) {
      expect(thresholds).toHaveLength(LEVELS)
      expect([...thresholds].sort((a, b) => a - b)).toEqual(thresholds)
    }
  })
})
