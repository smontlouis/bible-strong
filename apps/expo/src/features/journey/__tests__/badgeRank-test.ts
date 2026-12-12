import { badgeRank, STEP_THRESHOLDS } from '../steps'

const ranks = (total: number) =>
  Array.from({ length: total }, (_, index) => {
    const { metal, pip, pips } = badgeRank(index, total)
    return `${metal} ${pip}/${pips}`
  })

describe('badgeRank', () => {
  it('ends every badge on the crown and shares the tiers before it between the metals', () => {
    expect(ranks(4)).toEqual(['bronze 1/1', 'silver 1/1', 'gold 1/1', 'crown 1/1'])
    expect(ranks(6)).toEqual([
      'bronze 1/2',
      'bronze 2/2',
      'silver 1/2',
      'silver 2/2',
      'gold 1/1',
      'crown 1/1',
    ])
    expect(ranks(7)).toEqual([
      'bronze 1/2',
      'bronze 2/2',
      'silver 1/2',
      'silver 2/2',
      'gold 1/2',
      'gold 2/2',
      'crown 1/1',
    ])
  })

  it('gives every family bronze, silver and gold before its crown', () => {
    for (const thresholds of Object.values(STEP_THRESHOLDS)) {
      const metals = new Set(ranks(thresholds.length).map(rank => rank.split(' ')[0]))
      expect([...metals]).toEqual(['bronze', 'silver', 'gold', 'crown'])
    }
  })
})
