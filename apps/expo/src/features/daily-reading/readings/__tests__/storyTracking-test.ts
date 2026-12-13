import { createStoryVisit } from '../storyTracking'

jest.mock('~redux/modules/activity', () => ({ recordActivity: jest.fn() }))

describe('createStoryVisit', () => {
  it('says where the reader stopped, once', () => {
    let time = 0
    const track = jest.fn()
    const visit = createStoryVisit({ kind: 'verse', now: () => time, track })
    visit.seen(0, 6)
    visit.seen(2, 6)
    visit.seen(1, 6)
    visit.prayed()
    time += 95_000
    visit.close()
    visit.close()
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith({
      format: 'story',
      kind: 'verse',
      seen: 3,
      total: 6,
      completed: false,
      prayed: true,
      deeper: false,
      seconds: 95,
    })
  })

  it('completes on the last card', () => {
    const track = jest.fn()
    const visit = createStoryVisit({ kind: 'book', now: () => 0, track })
    visit.seen(4, 5)
    visit.close()
    expect(track).toHaveBeenCalledWith(expect.objectContaining({ seen: 5, completed: true }))
  })
})
