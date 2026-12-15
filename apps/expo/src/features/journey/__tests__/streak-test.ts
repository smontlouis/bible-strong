import { deriveChapters, deriveDays, type ActivityDay } from '../activity'
import { addDays, computeStreak } from '../streak'

const TODAY = '2026-12-12'

/** Days from a pattern ending today: a number is the chapters read, '.' a missed day. */
const pattern = (...steps: (number | '.')[]) => {
  const days: Record<string, ActivityDay> = {}
  steps.forEach((step, index) => {
    if (step === '.') return
    const date = addDays(TODAY, index - steps.length + 1)
    days[date] = { kinds: ['read'], chapters: step }
  })
  return days
}

describe('computeStreak', () => {
  it('counts days in a row and waits for today', () => {
    const streak = computeStreak(pattern(1, 1, 1, '.'), TODAY)
    expect(streak.status).toBe('waiting')
    expect(streak.current).toBe(3)
    expect(streak.states[TODAY]).toBe('today')
  })

  it('lights the lamp once today is done', () => {
    const streak = computeStreak(pattern(1, 1), TODAY)
    expect(streak.status).toBe('lit')
    expect(streak.current).toBe(2)
  })

  it('catches up a missed day with one more chapter within 2 days', () => {
    const streak = computeStreak(pattern(1, 1, '.', 1, 2), TODAY)
    expect(streak.states[addDays(TODAY, -2)]).toBe('caught')
    expect(streak.current).toBe(5)
    expect(streak.catchUp).toEqual([])
  })

  it('catches up a missed day with the meditation or a plan day done on top of a chapter', () => {
    const days = pattern(1, 1, '.', 1, '.')
    days[TODAY] = { kinds: ['read', 'meditation'], chapters: 1 }
    const streak = computeStreak(days, TODAY)
    expect(streak.states[addDays(TODAY, -1)]).toBe('read')
    expect(streak.states[addDays(TODAY, -2)]).toBe('caught')
    expect(streak.catchUp).toEqual([])
  })

  it('catches up two missed days with a chapter, the meditation and a plan day', () => {
    const days = pattern(1, 1, '.', '.', '.')
    days[TODAY] = { kinds: ['read', 'meditation', 'plan'], chapters: 1 }
    const streak = computeStreak(days, TODAY)
    expect(streak.states[addDays(TODAY, -1)]).toBe('caught')
    expect(streak.states[addDays(TODAY, -2)]).toBe('caught')
    expect(streak.current).toBe(5)
  })

  it('does not catch up with the meditation alone', () => {
    const days = pattern(1, 1, '.', '.')
    days[TODAY] = { kinds: ['meditation'], chapters: 0 }
    const streak = computeStreak(days, TODAY)
    expect(streak.states[addDays(TODAY, -1)]).toBe('pending')
    expect(streak.catchUp).toHaveLength(1)
  })

  it('keeps a later missed day open when an earlier one puts the lamp out', () => {
    // Read, missed, read, missed, then two chapters today: the second missed day is caught up.
    const streak = computeStreak(pattern(1, '.', 1, '.', 2), TODAY)
    expect(streak.states[addDays(TODAY, -3)]).toBe('missed')
    expect(streak.states[addDays(TODAY, -1)]).toBe('caught')
    expect(streak.current).toBe(3)
    expect(streak.catchUp).toEqual([])
  })

  it('keeps a missed day open to catch up until its window passes', () => {
    const streak = computeStreak(pattern(1, 1, '.', '.'), TODAY)
    expect(streak.status).toBe('waiting')
    expect(streak.catchUp).toEqual([{ date: addDays(TODAY, -1), until: addDays(TODAY, 1) }])
  })

  it('puts the lamp out after the window, without reserve, and keeps the record', () => {
    const streak = computeStreak(pattern(1, 1, 1, 1, '.', 1, 1, 1), TODAY)
    expect(streak.states[addDays(TODAY, -3)]).toBe('missed')
    // The three days read after the missed one light the new lamp.
    expect(streak.current).toBe(3)
    expect(streak.record).toBe(4)
    expect(streak.status).toBe('lit')
  })

  it('earns a reserve each week, which covers a missed day on its own', () => {
    const week = Array.from({ length: 7 }, () => 1)
    const streak = computeStreak(pattern(...week, '.', 1, 1, 1), TODAY)
    expect(streak.states[addDays(TODAY, -3)]).toBe('reserve')
    expect(streak.reserves).toBe(0)
    expect(streak.current).toBe(10)
  })

  it('keeps 2 reserves at most', () => {
    const streak = computeStreak(pattern(...Array.from({ length: 30 }, () => 1)), TODAY)
    expect(streak.reserves).toBe(2)
    expect(streak.nextReserveIn).toBeNull()
  })

  it('counts the days of each year, which never go down', () => {
    const streak = computeStreak(pattern(1, '.', '.', '.', 1), TODAY)
    expect(streak.daysByYear['2026']).toBe(2)
    expect(streak.current).toBe(1)
  })
})

describe('the journal', () => {
  it('derives days and chapters from flags', () => {
    const doc = {
      days: { '2026-12-10': { meditation: true as const } },
      chapters: {
        '43-3': { '2026-12-10': true as const, '2026-12-12': true as const },
        '43-4': { '2026-12-12': true as const },
      },
    }
    expect(deriveDays([doc])['2026-12-12']).toEqual({ kinds: ['read'], chapters: 2 })
    expect(deriveDays([doc])['2026-12-10']).toEqual({ kinds: ['meditation', 'read'], chapters: 1 })
    expect(deriveChapters([doc])['43-3']).toEqual({
      first: '2026-12-10',
      last: '2026-12-12',
      count: 2,
    })
  })
})

describe('a lamp that went out', () => {
  it('leaves nothing to catch up after it', () => {
    const streak = computeStreak(pattern(1, '.', '.', '.', '.', '.'), TODAY)
    expect(streak.status).toBe('out')
    expect(streak.catchUp).toEqual([])
    expect(streak.states[addDays(TODAY, -1)]).toBeUndefined()
  })
})
