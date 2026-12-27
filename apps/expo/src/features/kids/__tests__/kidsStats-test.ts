import type { KidsStory } from '../kidsCatalog'
import { createKidsStoryVisit } from '../kidsStats'

jest.mock('~helpers/analytics', () => ({ trackAnalyticsEvent: jest.fn() }))

const story = { id: 'noel-1', pages: 5, series: { key: 'noel' } } as KidsStory

const read = (pages: number[], book = false) => {
  let time = 1_000
  const track = jest.fn()
  const visit = createKidsStoryVisit({ story, again: false, now: () => time, track })
  pages.forEach(visit.seen)
  time += 90_400
  visit.close(book)
  visit.close(book)
  return track
}

describe('the reading of a story, measured', () => {
  it('says how far the reader went, once', () => {
    const track = read([0, 1, 2, 1], true)
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith({
      story: 'noel-1',
      series: 'noel',
      seen: 3,
      total: 5,
      completed: false,
      again: false,
      book: true,
      seconds: 90,
    })
  })

  it('is complete once the page of the question is reached', () => {
    expect(read([0, 4]).mock.calls[0][0]).toMatchObject({ seen: 5, completed: false })
    expect(read([0, 4, 5]).mock.calls[0][0]).toMatchObject({ seen: 5, completed: true })
  })
})
