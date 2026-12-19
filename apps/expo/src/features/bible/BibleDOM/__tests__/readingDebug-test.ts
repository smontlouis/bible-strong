import { PROGRESS_WINDOW_MS } from '~features/reading-journal/readingDetection'
import { describeReading } from '../readingDebug'
import { createReadingMeter, IDLE_AFTER_MS } from '../readingMeter'

// Ten verses of 10 words: 80 words to cover, 16 s to give them.
const verses = Array.from({ length: 10 }, (_, index) => ({ verse: index + 1, words: 10 }))

const read = (visible: number[], seconds: number) => {
  const meter = createReadingMeter(verses, 0)
  visible.forEach(verse => meter.setVisible(verse, true))
  for (let second = 1; second <= seconds; second += 1) meter.tick(second * 1000)
  return meter
}

const stored = (since: number) => ({
  since,
  words: 100,
  covered: { 1: 10, 2: 10, 3: 10 },
  seconds: 12,
  visits: 1,
})

describe('describeReading', () => {
  it('adds what the page has not sent to the progress stored', () => {
    const snapshot = read([3, 4, 5], 4).snapshot(4000)
    expect(describeReading(snapshot, stored(0), 4000)).toEqual({
      status: 'counting',
      idleInSeconds: 86,
      coveredVerses: 5,
      measure: expect.objectContaining({ coveredWords: 50, coverage: 0.5, seconds: 16 }),
      requiredSeconds: 10,
      nextSendInSeconds: 26,
      isReadUnsent: false,
    })
  })

  it('tells the threshold is reached before the summary leaves', () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8]
    expect(describeReading(read(all, 15).snapshot(15000), undefined, 15000).isReadUnsent).toBe(
      false
    )
    expect(describeReading(read(all, 16).snapshot(16000), undefined, 16000).isReadUnsent).toBe(true)
  })

  it('forgets a progress older than the window', () => {
    const now = PROGRESS_WINDOW_MS
    const reading = describeReading(read([4], 2).snapshot(2000), stored(0), now)
    expect(reading).toMatchObject({ coveredVerses: 1, measure: { seconds: 2, coveredWords: 10 } })
  })

  it('says why the seconds do not count', () => {
    expect(describeReading(read([], 2).snapshot(2000), undefined, 2000).status).toBe('outOfZone')
    const late = IDLE_AFTER_MS + 1
    expect(describeReading(read([1], 2).snapshot(late), undefined, late)).toMatchObject({
      status: 'idle',
      idleInSeconds: 0,
    })
  })
})
