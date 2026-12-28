import type { ActivityYear } from '~features/reading-journal/journalModel'
import type { HighlightsObj, NotesObj, StudiesObj } from '~redux/modules/user'
import type { WordAnnotationsObj } from '~redux/modules/user/wordAnnotations'
import {
  getFirstMonth,
  getMonthEntries,
  getMonthRecap,
  inDayOrder,
  matchesDayFilter,
  type HistoryDaySources,
} from '../historyDays'
import type { HistoryItem } from '../historyModel'

const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).getTime()

const year = (overrides: Partial<ActivityYear> = {}): ActivityYear => ({
  days: {},
  chapters: {},
  plans: {},
  ...overrides,
})

const sources = (overrides: Partial<HistoryDaySources> = {}): HistoryDaySources => ({
  journal: {},
  highlights: {},
  wordAnnotations: {},
  notes: {},
  noteReference: () => undefined,
  studies: {},
  version: 'LSG',
  ...overrides,
})

const visit = (chapter: number, date: number): HistoryItem => ({
  id: `john-${chapter}`,
  schemaVersion: 2,
  type: 'verse',
  book: 43,
  chapter,
  verse: 5,
  version: 'KJV',
  date,
})

describe('getMonthEntries', () => {
  it('makes one entry of a chapter opened and read on the same day', () => {
    const days = getMonthEntries(
      '2026-12',
      { '2026-12-24': [visit(1, at(24, 19)), visit(2, at(24, 20))] },
      sources({
        journal: {
          '2026': year({
            days: { '2026-12-24': { read: true } },
            chapters: { '43-1': { '2026-12-24': true } },
          }),
        },
      })
    )

    expect(days['2026-12-24']).toEqual([
      expect.objectContaining({ key: 'chapter:43-1', reading: 'read', time: at(24, 19) }),
      expect.objectContaining({ key: 'chapter:43-2', reading: 'opened' }),
    ])
    // The visit knows where the chapter was opened: it opens there again.
    expect(days['2026-12-24'][0]).toMatchObject({ item: { version: 'KJV', verse: 5 } })
  })

  it('tells a chapter heard, and one read elsewhere, which a reading in the app takes over', () => {
    const days = getMonthEntries(
      '2026-12',
      {},
      sources({
        journal: {
          '2026': year({
            days: { '2026-12-10': { audio: true }, '2026-12-11': { read: true } },
            chapters: { '43-1': { '2026-12-10': true }, '43-2': { '2026-12-11': true } },
            elsewhere: {
              '43-2': { '2026-12-11': { read: true, at: '2026-12-11T10:00:00.000Z' } },
              '43-3': {
                '2026-12-11': { read: true, at: '2026-12-11T10:00:00.000Z' },
                before: { read: true, at: '2026-12-11T10:00:00.000Z' },
              },
              '43-4': { '2026-12-11': { read: false, at: '2026-12-11T10:00:00.000Z' } },
            },
          }),
        },
      })
    )

    expect(days['2026-12-10']).toEqual([expect.objectContaining({ reading: 'heard' })])
    expect(
      days['2026-12-11'].map(entry => [entry.key, 'reading' in entry && entry.reading])
    ).toEqual([
      ['chapter:43-2', 'read'],
      ['chapter:43-3', 'elsewhere'],
    ])
    expect(getMonthRecap(days).chapters).toBe(2)
  })

  it('groups the verses of one highlight, and leaves the other months out', () => {
    const highlight = (date: number) => ({ color: 'color1', date })
    const days = getMonthEntries(
      '2026-12',
      {},
      sources({
        highlights: {
          '42-2-10': highlight(at(24)),
          '42-2-11': highlight(at(24)),
          '42-2-14': highlight(at(24) + 1),
          '1-1-1': highlight(new Date(2026, 10, 3).getTime()),
        } as HighlightsObj,
      })
    )

    expect(Object.keys(days)).toEqual(['2026-12-24'])
    expect(days['2026-12-24']).toEqual([
      expect.objectContaining({ kind: 'highlight', verseKeys: ['42-2-10', '42-2-11'] }),
      expect.objectContaining({ kind: 'highlight', verseKeys: ['42-2-14'] }),
    ])
  })

  it('keeps the version words were highlighted in, and leaves a note its own words', () => {
    const annotation = (date: number, extra = {}) => ({
      version: 'KJV',
      ranges: [{ verseKey: '43-3-16' }],
      date,
      ...extra,
    })
    const days = getMonthEntries(
      '2026-12',
      {},
      sources({
        wordAnnotations: {
          a: annotation(at(5)),
          b: annotation(at(7), { noteId: 'note' }),
        } as unknown as WordAnnotationsObj,
      })
    )

    expect(Object.keys(days)).toEqual(['2026-12-05'])
    expect(days['2026-12-05'][0]).toMatchObject({ verseKeys: ['43-3-16'], version: 'KJV' })
  })

  it('counts a study once in the month, on the day it was started and the last it was edited', () => {
    const days = getMonthEntries(
      '2026-12',
      {},
      sources({
        studies: {
          ruth: { title: 'Ruth', created_at: at(6), modified_at: at(19) },
        } as unknown as StudiesObj,
        notes: { shepherd: { title: 'Ce berger', description: '', date: at(6, 8) } } as NotesObj,
      })
    )

    expect(days['2026-12-06'].map(entry => entry.key)).toEqual(['study:ruth', 'note:shepherd'])
    expect(days['2026-12-19']).toHaveLength(1)
    expect(getMonthRecap(days)).toEqual({ chapters: 0, highlights: 0, notes: 1, studies: 1 })
  })

  it('names the meditation when the day knows which one, and says it was done otherwise', () => {
    const meditation: HistoryItem = {
      id: 'm',
      schemaVersion: 2,
      type: 'meditation',
      collectionId: 'c',
      readingId: 'r',
      title: 'Paix sur la terre',
      date: at(21),
    }
    const flags = { meditation: true as const }
    const days = getMonthEntries(
      '2026-12',
      { '2026-12-21': [meditation] },
      sources({ journal: { '2026': year({ days: { '2026-12-21': flags, '2026-12-22': flags } }) } })
    )

    expect(days['2026-12-21']).toEqual([expect.objectContaining({ kind: 'visit' })])
    expect(days['2026-12-22']).toEqual([
      expect.objectContaining({ kind: 'done', what: 'meditation' }),
    ])
    expect(matchesDayFilter(days['2026-12-22'][0], 'plan')).toBe(true)
    expect(matchesDayFilter(days['2026-12-22'][0], 'bible')).toBe(false)
  })
})

describe('inDayOrder', () => {
  it('tells the day as it went, what has no time last', () => {
    const { '2026-12-24': entries } = getMonthEntries(
      '2026-12',
      { '2026-12-24': [visit(1, at(24, 19)), visit(2, at(24, 7))] },
      sources({
        journal: {
          '2026': year({
            days: { '2026-12-24': { read: true, meditation: true } },
            chapters: { '43-1': { '2026-12-24': true } },
          }),
        },
      })
    )

    expect(entries.map(entry => entry.key)).toEqual([
      'chapter:43-1',
      'done:meditation',
      'chapter:43-2',
    ])
    expect(inDayOrder(entries).map(entry => entry.key)).toEqual([
      'chapter:43-2',
      'chapter:43-1',
      'done:meditation',
    ])
  })
})

describe('getFirstMonth', () => {
  it('goes back to the oldest thing dated, the current month without any', () => {
    expect(getFirstMonth('2026-12', [], sources())).toBe('2026-12')
    expect(
      getFirstMonth(
        '2026-12',
        ['2026-11-02'],
        sources({
          highlights: {
            '1-1-1': { color: 'color1', date: new Date(2021, 4, 3, 12).getTime() },
          } as HighlightsObj,
        })
      )
    ).toBe('2021-05')
  })
})
