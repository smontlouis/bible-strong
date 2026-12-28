import type { HistoryItem, HistoryItemInput } from '../historyModel'
import {
  clearVisits,
  getDayVisits,
  getMonthVisits,
  getVisitDays,
  recordVisit,
  removeVisits,
  startVisitLog,
} from '../visitLog'

const mockValues = new Map<string, string>()
jest.mock('~helpers/storage', () => ({
  storage: {
    getString: (key: string) => mockValues.get(key),
    set: (key: string, value: string) => mockValues.set(key, value),
    remove: (key: string) => mockValues.delete(key),
  },
}))

const at = (day: number, hour = 10, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()

const chapter = (number: number, date: number): HistoryItemInput => ({
  type: 'verse',
  book: 43,
  chapter: number,
  verse: 1,
  version: 'LSG',
  date,
})

const chaptersOf = (items: HistoryItem[]) =>
  items.map(item => (item.type === 'verse' ? Number(item.chapter) : item.type))

describe('visitLog', () => {
  beforeEach(() => mockValues.clear())

  it('keeps a chapter on every day it was opened', () => {
    recordVisit(chapter(3, at(12)))
    recordVisit(chapter(3, at(24)))

    expect(getVisitDays()).toEqual(['2026-12-12', '2026-12-24'])
    expect(chaptersOf(getDayVisits('2026-12-12'))).toEqual([3])
    expect(chaptersOf(getDayVisits('2026-12-24'))).toEqual([3])
  })

  it('keeps one entry per entity and per day, at its last visit', () => {
    recordVisit(chapter(3, at(12, 8)))
    recordVisit(chapter(4, at(12, 9)))
    recordVisit(chapter(3, at(12, 21)))

    const visits = getDayVisits('2026-12-12')
    expect(chaptersOf(visits)).toEqual([3, 4])
    expect(visits[0].date).toBe(at(12, 21))
  })

  it('counts a visit before 3 a.m. for the day before, as the reading journal does', () => {
    recordVisit(chapter(3, at(13, 1)))

    expect(getVisitDays()).toEqual(['2026-12-12'])
  })

  it('starts with the days the History still knows, once', () => {
    const known = [
      { ...chapter(5, at(20)), id: 'b', schemaVersion: 2 },
      { ...chapter(4, at(18)), id: 'a', schemaVersion: 2 },
    ] as HistoryItem[]
    startVisitLog(known)
    startVisitLog([{ ...chapter(9, at(1)), id: 'c', schemaVersion: 2 } as HistoryItem])

    expect(getVisitDays()).toEqual(['2026-12-18', '2026-12-20'])
  })

  it('takes a removed entry out of every day, and drops the days left empty', () => {
    recordVisit(chapter(3, at(12)))
    recordVisit(chapter(3, at(24)))
    recordVisit(chapter(4, at(24)))
    removeVisits(getDayVisits('2026-12-12')[0])

    expect(getVisitDays()).toEqual(['2026-12-24'])
    expect(chaptersOf(getDayVisits('2026-12-24'))).toEqual([4])
  })

  it('reads a month, and forgets everything once cleared', () => {
    recordVisit(chapter(3, at(12)))
    recordVisit(chapter(3, new Date(2026, 10, 30, 12).getTime()))
    expect(Object.keys(getMonthVisits('2026-12', 0))).toEqual(['2026-12-12'])

    clearVisits()
    expect(getVisitDays()).toEqual([])
    expect(getDayVisits('2026-12-12')).toEqual([])
    // Cleared is not absent: the log does not start again from an older History.
    startVisitLog([{ ...chapter(9, at(1)), id: 'c', schemaVersion: 2 } as HistoryItem])
    expect(getVisitDays()).toEqual([])
  })
})
