import {
  type ActivityJournal,
  emptyActivityYear,
  getElsewhereWrites,
  mergeActivityYears,
} from '~features/reading-journal/journalModel'

import { deriveChapters, deriveDays, isElsewhereDay } from '../activity'
import {
  changesOf,
  chaptersHeld,
  chaptersSettled,
  type ElsewhereDay,
  heldAfter,
  pickBook,
  picksForDay,
  togglePick,
} from '../elsewhere'
import { computeRealJourney } from '../journey'
import { computeStreak } from '../streak'

jest.mock('~i18n', () => ({ t: (key: string) => key }))

const TODAY = '2027-01-01'
const YESTERDAY = '2026-12-31'

const journalRead = (chapters: Record<string, string[]>): ActivityJournal => {
  const journal: ActivityJournal = {}
  for (const [chapter, dates] of Object.entries(chapters))
    for (const date of dates)
      journal[date.slice(0, 4)] = mergeActivityYears(
        journal[date.slice(0, 4)] ?? emptyActivityYear(),
        { days: { [date]: { read: true } }, chapters: { [chapter]: { [date]: true } } }
      )
  return journal
}

let clock = 0
const save = (journal: ActivityJournal, day: ElsewhereDay, ...keys: string[]) => {
  const at = new Date(Date.UTC(2027, 0, 1, 12, 0, (clock += 1))).toISOString()
  const next = { ...journal }
  const changes = changesOf(journal, new Set(keys), day, TODAY)
  for (const [year, write] of Object.entries(getElsewhereWrites(journal, changes, at)))
    next[year] = mergeActivityYears(journal[year] ?? emptyActivityYear(), write)
  return next
}

describe('« J’ai lu ailleurs »', () => {
  it('writes yesterday in its own year, and « Avant » without a date in this one', () => {
    expect(changesOf({}, new Set(['43-3']), 'yesterday', TODAY)).toEqual([
      { year: '2026', chapter: '43-3', when: YESTERDAY, read: true },
    ])
    expect(changesOf({}, new Set(['43-3']), 'before', TODAY)).toEqual([
      { year: '2027', chapter: '43-3', when: 'before', read: true },
    ])
  })

  it('takes a chapter back, and marks it again', () => {
    const marked = save({}, 'today', '43-3', '43-4')
    expect([...chaptersHeld(marked, 'today', TODAY)]).toEqual(['43-3', '43-4'])
    const back = save(marked, 'today', '43-3')
    expect([...chaptersHeld(back, 'today', TODAY)]).toEqual(['43-4'])
    expect(Object.keys(deriveChapters(Object.values(back)))).toEqual(['43-4'])
    expect(chaptersHeld(save(back, 'today', '43-3'), 'today', TODAY).size).toBe(2)
  })

  it('« Avant » also takes back the dated marks older than yesterday', () => {
    const old = mergeActivityYears(emptyActivityYear(), {
      elsewhere: { '1-1': { '2026-12-20': { read: true, at: '2026-12-20T10:00:00.000Z' } } },
    })
    const journal = { '2026': old }
    expect([...chaptersHeld(journal, 'before', TODAY)]).toEqual(['1-1'])
    expect(deriveChapters(Object.values(save(journal, 'before', '1-1')))).toEqual({})
  })

  it('leaves alone what the day already knows', () => {
    const journal = save(journalRead({ '1-1': [TODAY], '1-2': ['2026-11-02'] }), 'yesterday', '1-3')
    // Read here long ago, a chapter read again on paper can still light today's lamp.
    expect([...chaptersSettled(journal, 'today', TODAY)]).toEqual(['1-1'])
    expect([...chaptersSettled(journal, 'before', TODAY)].sort()).toEqual(['1-1', '1-2', '1-3'])
    const none = new Set<string>()
    expect(togglePick(none, '1-1', new Set(['1-1']))).toBe(none)
    expect([...togglePick(none, '1-2', none)]).toEqual(['1-2'])
    expect(togglePick(new Set(['1-2']), '1-2', none).size).toBe(0)
  })

  it('« Tout le livre » marks what is left of a book, then clears it', () => {
    const book = ['57-1', '57-2', '57-3']
    const held = new Set(['57-1'])
    const settled = new Set(['57-3'])
    const all = pickBook(new Set(['1-1']), book, held, settled)!
    expect(all.marks).toBe(true)
    expect([...all.picks]).toEqual(['1-1', '57-2'])
    const none = pickBook(all.picks, book, held, settled)!
    expect(none.marks).toBe(false)
    expect([...heldAfter(held, none.picks)]).toEqual(['1-1'])
    expect(pickBook(new Set(), book, new Set(), new Set(book))).toBeUndefined()
  })

  it('« Tout le livre » marks again the chapters about to be taken back', () => {
    const held = new Set(['57-1', '57-2'])
    const next = pickBook(new Set(['57-1']), ['57-1', '57-2'], held, new Set())!
    expect(next.marks).toBe(true)
    expect(next.picks.size).toBe(0)
  })

  it('carries the chapters to mark to another day, not the ones to take back', () => {
    const journal = save(journalRead({ '1-1': ['2026-11-02'] }), 'today', '1-2')
    const picks = new Set(['1-1', '1-2', '1-3'])
    expect([...picksForDay(journal, picks, 'today', 'yesterday', TODAY)]).toEqual(['1-1', '1-3'])
    expect([...picksForDay(journal, picks, 'today', 'before', TODAY)]).toEqual(['1-3'])
  })
})

describe('what a reading elsewhere counts for', () => {
  it('lights the lamp when dated, one chapter at a time', () => {
    const journal = save(save({}, 'yesterday', '1-1'), 'today', '1-2', '1-3')
    const days = deriveDays(Object.values(journal))
    expect(days).toEqual({
      [YESTERDAY]: { kinds: [], chapters: 1 },
      [TODAY]: { kinds: [], chapters: 2 },
    })
    expect(isElsewhereDay(days[TODAY])).toBe(true)
    const streak = computeStreak(days, TODAY)
    expect(streak.status).toBe('lit')
    expect(streak.current).toBe(2)
  })

  it('« Avant » fills the map only: no day, no level of « Lire »', () => {
    const docs = Object.values(save({}, 'before', '1-1'))
    expect(deriveDays(docs)).toEqual({})
    expect(deriveChapters(docs)).toEqual({ '1-1': { count: 0, elsewhere: true } })
    const levels = (list: typeof docs) =>
      computeRealJourney(TODAY, list, {
        highlights: {},
        notes: {},
        noteVerse: () => undefined,
        studies: {},
        cards: {},
      }).families.find(family => family.id === 'read')!.count
    expect(levels(docs)).toBe(0)
    expect(levels(Object.values(save({}, 'today', '1-1')))).toBe(1)
  })

  it('gives way to a reading in the app, which counts once on a day', () => {
    const journal = save(journalRead({ '1-1': [TODAY] }), 'yesterday', '1-1')
    const docs = Object.values(journal)
    expect(deriveChapters(docs)['1-1']).toEqual({ first: YESTERDAY, last: TODAY, count: 2 })
    const same = mergeActivityYears(journal['2027'], {
      elsewhere: { '1-1': { [TODAY]: { read: true, at: '2027-01-01T10:00:00.000Z' } } },
    })
    expect(deriveDays([same])[TODAY]).toEqual({ kinds: ['read'], chapters: 1 })
    expect(isElsewhereDay(deriveDays([same])[TODAY])).toBe(false)
  })
})
