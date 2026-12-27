import { queueSteps, type StepAnnouncement } from '../stepAnnouncements'

const ids = () => {
  let id = 0
  return () => ++id
}

const summary = (queue: StepAnnouncement[]) =>
  queue.map(item => `${item.family} ${item.level}${item.more ? ` +${item.more}` : ''}`)

describe('queueSteps', () => {
  it('announces up to three steps one after the other', () => {
    const queue = queueSteps(
      [],
      [
        { family: 'keep', level: 2 },
        { family: 'annotate', level: 7 },
      ],
      ids()
    )
    expect(summary(queue)).toEqual(['keep 2', 'annotate 7'])
  })

  it('keeps three and lets the third count the others', () => {
    const queue = queueSteps(
      [],
      [
        { family: 'read', level: 0 },
        { family: 'keep', level: 1 },
        { family: 'annotate', level: 2 },
        { family: 'build', level: 3 },
        { family: 'meet', level: 4 },
      ],
      ids()
    )
    expect(summary(queue)).toEqual(['read 0', 'keep 1', 'annotate 2 +2'])
  })

  it('adds to the count of a full queue', () => {
    const next = ids()
    const full = queueSteps(
      [],
      [
        { family: 'read', level: 0 },
        { family: 'keep', level: 1 },
        { family: 'annotate', level: 2 },
        { family: 'build', level: 3 },
      ],
      next
    )
    const queue = queueSteps(full, [{ family: 'meet', level: 4 }], next)
    expect(summary(queue)).toEqual(['read 0', 'keep 1', 'annotate 2 +2'])
  })
})
