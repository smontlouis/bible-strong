import {
  BOOK_LAST_PAGE_MIN_SECONDS,
  bookLastSpreadSeconds,
  countVerseWords,
  createReadingMeter,
  IDLE_AFTER_MS,
  isBookChapterFinished,
} from '../readingMeter'

describe('countVerseWords', () => {
  it('counts words, not markup or Strong numbers', () => {
    expect(countVerseWords("Car Dieu a tant aimé le monde qu'il a donné")).toBe(10)
    expect(countVerseWords('Au <i>commencement</i> 07225 Dieu')).toBe(3)
    expect(countVerseWords(undefined)).toBe(0)
  })
})

describe('createReadingMeter', () => {
  const verses = [
    { verse: 1, words: 10 },
    { verse: 2, words: 20 },
    { verse: 3, words: 30 },
  ]

  it('covers the verses that stayed a second in the zone and counts the seconds', () => {
    const meter = createReadingMeter(verses, 0)
    meter.setVisible(1, true)
    meter.setVisible(2, true)
    for (let second = 1; second <= 4; second += 1) meter.tick(second * 1000)
    meter.setVisible(1, false)
    meter.tick(5000)
    expect(meter.takeSummary()).toEqual({
      words: 60,
      covered: [
        [1, 10],
        [2, 20],
      ],
      seconds: 5,
    })
    expect(meter.takeSummary()).toBeUndefined()
  })

  it('counts nothing while idle or with no verse in the zone', () => {
    const meter = createReadingMeter(verses, 0)
    for (let second = 1; second <= 10; second += 1) meter.tick(second * 1000)
    meter.setVisible(3, true)
    meter.tick(IDLE_AFTER_MS + 1)
    expect(meter.isIdle(IDLE_AFTER_MS + 1)).toBe(true)
    expect(meter.takeSummary()).toBeUndefined()
    meter.interact(IDLE_AFTER_MS + 2)
    for (let second = 0; second < 5; second += 1) meter.tick(IDLE_AFTER_MS + 3 + second)
    expect(meter.takeSummary()).toEqual({ words: 60, covered: [[3, 30]], seconds: 5 })
  })

  it('ignores a verse that is not in the chapter', () => {
    const meter = createReadingMeter(verses, 0)
    meter.setVisible(9, true)
    meter.tick(1000)
    expect(meter.takeSummary()).toBeUndefined()
  })

  it('sends what a long visit adds after its first summary, however short', () => {
    const meter = createReadingMeter(verses, 0)
    meter.setVisible(1, true)
    for (let second = 1; second <= 30; second += 1) meter.tick(second * 1000)
    expect(meter.pendingSeconds()).toBe(30)
    expect(meter.takeSummary()).toEqual({ words: 60, covered: [[1, 10]], seconds: 30 })
    expect(meter.pendingSeconds()).toBe(0)
    meter.setVisible(1, false)
    meter.setVisible(2, true)
    meter.tick(31000)
    meter.tick(32000)
    expect(meter.takeSummary()).toEqual({ words: 60, covered: [[2, 20]], seconds: 2 })
  })

  it('shows its counts without touching them, and keeps the seconds of the whole visit', () => {
    const meter = createReadingMeter(verses, 0)
    meter.setVisible(2, true)
    meter.setVisible(1, true)
    for (let second = 1; second <= 6; second += 1) meter.tick(second * 1000)
    const counts = {
      words: 60,
      verseCount: 3,
      visible: [1, 2],
      covered: [
        [2, 20],
        [1, 10],
      ],
      seconds: 6,
      visitSeconds: 6,
      idleInMs: IDLE_AFTER_MS - 6000,
    }
    expect(meter.snapshot(6000)).toEqual(counts)
    expect(meter.snapshot(6000)).toEqual(counts)
    expect(meter.takeSummary()).toMatchObject({ seconds: 6 })
    meter.tick(7000)
    expect(meter.snapshot(7000)).toMatchObject({ seconds: 1, visitSeconds: 7 })
  })
})

describe('isBookChapterFinished', () => {
  // 600 words on 4 spreads: 150 words a spread, 30 s to read, 10 s make the last one read.
  const chapter = { chapterWords: 600, spreadCount: 4 }

  it('needs a third of the last spread’s reading time on it', () => {
    expect(bookLastSpreadSeconds(600, 4)).toBe(10)
    expect(isBookChapterFinished({ ...chapter, seenSpreads: 4, lastSpreadSeconds: 9 })).toBe(false)
    expect(isBookChapterFinished({ ...chapter, seenSpreads: 4, lastSpreadSeconds: 10 })).toBe(true)
  })

  it('does not take a jump to the last spread for a reading', () => {
    expect(isBookChapterFinished({ ...chapter, seenSpreads: 1, lastSpreadSeconds: 60 })).toBe(false)
    expect(isBookChapterFinished({ ...chapter, seenSpreads: 2, lastSpreadSeconds: 60 })).toBe(true)
  })

  it('gives a short last page a few seconds', () => {
    expect(bookLastSpreadSeconds(20, 1)).toBe(BOOK_LAST_PAGE_MIN_SECONDS)
    expect(
      isBookChapterFinished({
        chapterWords: 20,
        spreadCount: 1,
        seenSpreads: 1,
        lastSpreadSeconds: 4,
      })
    ).toBe(true)
  })
})
