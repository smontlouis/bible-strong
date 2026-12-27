import {
  addChapterVisit,
  decodeChapterVisit,
  measureChapterProgress,
  PROGRESS_WINDOW_MS,
} from '../readingDetection'

// A chapter of 10 verses of 65 words: 650 words.
const verses = Array.from({ length: 10 }, (_, index) => [index + 1, 65] as [number, number])
const visit = (covered: [number, number][], seconds: number) => ({
  book: 43,
  chapter: 3,
  words: 650,
  covered,
  seconds,
})

describe('addChapterVisit', () => {
  it('reads a chapter covered at 80 % with 0.2 s per covered word', () => {
    // 8 verses: 520 words, so 104 seconds.
    const short = addChapterVisit({}, '43-3', visit(verses.slice(0, 8), 103), 0)
    expect(short.measure).toMatchObject({ coverage: 0.8, isRead: false })
    const enough = addChapterVisit({}, '43-3', visit(verses.slice(0, 8), 104), 0)
    expect(enough.measure.isRead).toBe(true)
    expect(enough.progress).toEqual({})
  })

  it('does not read a chapter scrolled through', () => {
    const { measure } = addChapterVisit({}, '43-3', visit(verses, 20), 0)
    expect(measure).toMatchObject({ coverage: 1, isRead: false })
  })

  it('does not read a chapter studied on a few verses', () => {
    const { measure } = addChapterVisit({}, '43-3', visit(verses.slice(0, 3), 600), 0)
    expect(measure.isRead).toBe(false)
  })

  it('adds up visits of the last 7 days', () => {
    const first = addChapterVisit({}, '43-3', visit(verses.slice(0, 5), 70), 0)
    expect(first.measure.isRead).toBe(false)
    const second = addChapterVisit(
      first.progress,
      '43-3',
      visit(verses.slice(4), 60),
      PROGRESS_WINDOW_MS - 1
    )
    expect(second.measure).toMatchObject({ coverage: 1, seconds: 130, visits: 2, isRead: true })
  })

  it('adds a checkpoint to the visit without counting a visit', () => {
    const first = addChapterVisit(
      {},
      '43-3',
      { ...visit(verses.slice(0, 4), 30), checkpoint: true },
      0
    )
    expect(first.measure).toMatchObject({ visits: 0, isRead: false })
    const end = addChapterVisit(first.progress, '43-3', visit(verses.slice(4, 8), 80), 1000)
    expect(end.measure).toMatchObject({ coverage: 0.8, seconds: 110, visits: 1, isRead: true })
  })

  it('starts again after 7 days', () => {
    const first = addChapterVisit({}, '43-3', visit(verses.slice(0, 5), 70), 0)
    const second = addChapterVisit(
      first.progress,
      '43-3',
      visit(verses.slice(4), 60),
      PROGRESS_WINDOW_MS
    )
    expect(second.measure).toMatchObject({ visits: 1, isRead: false })
  })

  it('never counts more covered words than the chapter holds', () => {
    expect(
      measureChapterProgress({ since: 0, words: 100, covered: { 1: 300 }, seconds: 30, visits: 1 })
    ).toMatchObject({ coveredWords: 100, coverage: 1 })
  })
})

describe('decodeChapterVisit', () => {
  it('takes a well-formed visit only', () => {
    expect(decodeChapterVisit({ kind: 'reading', ...visit([[1, 65]], 30) })).toEqual(
      visit([[1, 65]], 30)
    )
    expect(decodeChapterVisit({ ...visit([[1, 65]], 30), covered: [[1]] })).toBeUndefined()
    expect(decodeChapterVisit({ ...visit([], 30), seconds: -1 })).toBeUndefined()
    expect(decodeChapterVisit(null)).toBeUndefined()
  })
})

describe('a chapter finished in reading mode', () => {
  it('is read, whatever the counts of the visit', () => {
    const { measure, progress } = addChapterVisit(
      {},
      '43-3',
      { ...visit(verses.slice(0, 2), 10), finished: true },
      0
    )
    expect(measure.isRead).toBe(true)
    expect(progress).toEqual({})
  })

  it('keeps its mark through the bridge', () => {
    expect(decodeChapterVisit({ ...visit([], 10), finished: true })).toMatchObject({
      finished: true,
    })
    expect(decodeChapterVisit({ ...visit([], 10), finished: 'yes' })).not.toHaveProperty('finished')
  })
})
