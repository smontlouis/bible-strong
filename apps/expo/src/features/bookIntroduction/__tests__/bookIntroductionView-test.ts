import { getBookIntroductionMenuActions, keepsBookOverviewsSmall } from '../bookIntroductionView'

describe('the overviews at the head of a first chapter (ADR-0121)', () => {
  it('stay small when the reader goes through the introductions between books', () => {
    expect(keepsBookOverviewsSmall({ bookIntroductions: true, book: 43, chapter: 1 })).toBe(true)
  })

  it('show in full when the introductions are off between books', () => {
    expect(keepsBookOverviewsSmall({ bookIntroductions: false, book: 43, chapter: 1 })).toBe(false)
  })

  it('show in full on any other chapter, and outside the 66 books', () => {
    expect(keepsBookOverviewsSmall({ bookIntroductions: true, book: 43, chapter: 2 })).toBe(false)
    expect(keepsBookOverviewsSmall({ bookIntroductions: true, book: 67, chapter: 1 })).toBe(false)
  })
})

describe('the chapter menu on a Book introduction', () => {
  const actions = ['parallel', 'history', 'bookmark', 'share-link', 'export', 'open-tab'].map(
    id => ({ id })
  )

  it('offers neither a bookmark nor an export of chapter 1', () => {
    expect(getBookIntroductionMenuActions(true, actions).map(action => action.id)).toEqual([
      'parallel',
      'history',
      'share-link',
      'open-tab',
    ])
  })

  it('keeps every action on a chapter', () => {
    expect(getBookIntroductionMenuActions(false, actions)).toBe(actions)
  })
})
