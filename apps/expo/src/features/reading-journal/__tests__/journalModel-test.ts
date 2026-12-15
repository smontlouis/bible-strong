import {
  emptyActivityYear,
  getActivityEntryWrite,
  getChapterReadings,
  getChaptersReadByDay,
  getFirstDateWrite,
  getJournalDate,
  getMissingActivity,
  mergeActivityYears,
  parseActivityYear,
} from '../journalModel'

describe('getJournalDate', () => {
  it('counts reading before 3 a.m. for the day before', () => {
    expect(getJournalDate(new Date(2026, 11, 12, 2, 59))).toBe('2026-12-11')
    expect(getJournalDate(new Date(2026, 11, 12, 3, 0))).toBe('2026-12-12')
    expect(getJournalDate(new Date(2027, 0, 1, 1, 0))).toBe('2026-12-31')
  })
})

describe('getActivityEntryWrite', () => {
  it('writes only the flags the year lacks', () => {
    const write = getActivityEntryWrite(undefined, {
      date: '2026-12-12',
      kind: 'read',
      chapter: '43-3',
    })
    expect(write).toEqual({
      days: { '2026-12-12': { read: true } },
      chapters: { '43-3': { '2026-12-12': true } },
    })
    const year = mergeActivityYears(emptyActivityYear(), write!)
    expect(
      getActivityEntryWrite(year, { date: '2026-12-12', kind: 'read', chapter: '43-3' })
    ).toBeUndefined()
    expect(
      getActivityEntryWrite(year, { date: '2026-12-12', kind: 'read', chapter: '43-4' })
    ).toEqual({ chapters: { '43-4': { '2026-12-12': true } } })
  })

  it('keeps the first completion of a plan', () => {
    const year = mergeActivityYears(emptyActivityYear(), { plans: { p1: '2026-12-01' } })
    expect(
      getActivityEntryWrite(year, { date: '2026-12-12', kind: 'plan', completedPlanId: 'p1' })
    ).toEqual({ days: { '2026-12-12': { plan: true } } })
  })
})

describe('parseActivityYear', () => {
  it('drops what is not a flag, a date or a chapter', () => {
    expect(
      parseActivityYear({
        days: { '2026-12-12': { read: true, audio: 'yes', other: true }, nope: { read: true } },
        chapters: { '43-3': { '2026-12-12': true, '2026-12-13': false }, 'x.y': {} },
        plans: { p1: '2026-12-12', p2: 3 },
      })
    ).toEqual({
      days: { '2026-12-12': { read: true } },
      chapters: { '43-3': { '2026-12-12': true } },
      plans: { p1: '2026-12-12' },
    })
    expect(parseActivityYear(undefined)).toEqual(emptyActivityYear())
  })
})

describe('getMissingActivity', () => {
  it('finds what the device holds and the account lacks', () => {
    const local = parseActivityYear({
      days: { '2026-12-11': { read: true, meditation: true }, '2026-12-12': { audio: true } },
      chapters: { '1-1': { '2026-12-11': true }, '19-23': { '2026-12-12': true } },
      plans: { p1: '2026-12-11' },
    })
    const remote = parseActivityYear({
      days: { '2026-12-11': { read: true } },
      chapters: { '1-1': { '2026-12-11': true } },
      plans: { p1: '2026-12-11' },
    })
    expect(getMissingActivity(local, remote)).toEqual({
      days: { '2026-12-11': { meditation: true }, '2026-12-12': { audio: true } },
      chapters: { '19-23': { '2026-12-12': true } },
    })
    expect(getMissingActivity(remote, local)).toBeUndefined()
  })
})

describe('derived counts', () => {
  const year = parseActivityYear({
    chapters: {
      '1-1': { '2026-12-10': true, '2026-12-12': true },
      '1-2': { '2026-12-12': true },
    },
  })

  it('counts the chapters of each day', () => {
    expect(getChaptersReadByDay(year)).toEqual({ '2026-12-10': 1, '2026-12-12': 2 })
  })

  it('gives first, last and count of a chapter', () => {
    expect(getChapterReadings(year, '1-1')).toEqual({
      first: '2026-12-10',
      last: '2026-12-12',
      count: 2,
    })
    expect(getChapterReadings(year, '2-1')).toBeUndefined()
  })
})

describe('first dates (« Mon parcours »)', () => {
  it('writes a first date once, and moves it only earlier', () => {
    const write = getFirstDateWrite(undefined, 'words', 'G3056', '2026-12-10')
    expect(write).toEqual({ words: { G3056: '2026-12-10' } })
    const year = mergeActivityYears(emptyActivityYear(), write!)
    expect(getFirstDateWrite(year, 'words', 'G3056', '2026-12-12')).toBeUndefined()
    expect(getFirstDateWrite(year, 'words', 'G3056', '2026-12-01')).toEqual({
      words: { G3056: '2026-12-01' },
    })
    expect(getFirstDateWrite(year, 'words', 'bad key!', '2026-12-01')).toBeUndefined()
  })

  it('reads, merges and backfills them', () => {
    const remote = parseActivityYear({
      steps: { 'keep:10': '2026-12-01', 'bad key!': '2026-12-01', 'keep:1': 3 },
    })
    expect(remote.steps).toEqual({ 'keep:10': '2026-12-01' })
    expect(parseActivityYear({}).words).toBeUndefined()
    const local = mergeActivityYears(emptyActivityYear(), {
      steps: { 'keep:10': '2026-11-20', 'keep:25': '2026-12-11' },
    })
    expect(mergeActivityYears(local, remote).steps).toEqual({
      'keep:10': '2026-11-20',
      'keep:25': '2026-12-11',
    })
    expect(getMissingActivity(local, remote)).toEqual({
      steps: { 'keep:10': '2026-11-20', 'keep:25': '2026-12-11' },
    })
  })
})
