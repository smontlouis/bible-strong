import { catalogFailureTakesOver } from '../catalogScopes'

describe('catalogFailureTakesOver', () => {
  const settled = { isLoading: false, hasResults: false }

  it('keeps the passages and notes found when the only catalog, the people, cannot be read', () => {
    expect(catalogFailureTakesOver(['person'], { ...settled, hasResults: true })).toBe(false)
  })

  it('waits for the other sources before offering to retry the people and places', () => {
    expect(catalogFailureTakesOver(['person', 'place'], { ...settled, isLoading: true })).toBe(
      false
    )
  })

  it('offers to retry the people and places when nothing else was found', () => {
    expect(catalogFailureTakesOver(['person', 'place'], settled)).toBe(true)
  })

  it('shows nothing to retry when nothing failed', () => {
    expect(catalogFailureTakesOver([], settled)).toBe(false)
  })
})
