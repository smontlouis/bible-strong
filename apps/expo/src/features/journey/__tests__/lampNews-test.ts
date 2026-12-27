import type { ActivityDay } from '../activity'
import { lampNewsOf, planLampAlerts, reservesUsedRecently } from '../lampNews'
import { addDays, computeStreak } from '../streak'

const TODAY = '2026-12-12'

/** Days from a pattern ending on `end`: a number is the chapters read, '.' a missed day. */
const pattern = (end: string, ...steps: (number | '.')[]) => {
  const days: Record<string, ActivityDay> = {}
  steps.forEach((step, index) => {
    if (step === '.') return
    days[addDays(end, index - steps.length + 1)] = { kinds: ['read'], chapters: step }
  })
  return days
}

const read = (days: Record<string, ActivityDay>, date: string, chapters = 1) => ({
  ...days,
  [date]: { kinds: ['read' as const], chapters },
})

describe('lampNewsOf', () => {
  it('says the day is held once its first chapter is read', () => {
    const days = pattern(TODAY, 1, 1, 1, '.')
    const news = lampNewsOf(computeStreak(days, TODAY), computeStreak(read(days, TODAY), TODAY))
    expect(news).toEqual([{ kind: 'lit', days: 4 }])
  })

  it('says what is left to catch up when the day is held on a catch-up day', () => {
    const days = pattern(TODAY, 1, 1, '.', '.')
    const news = lampNewsOf(computeStreak(days, TODAY), computeStreak(read(days, TODAY), TODAY))
    expect(news).toEqual([{ kind: 'litOwing', days: 3, owed: [addDays(TODAY, -1)] }])
  })

  it('says the missed day is caught up by the second chapter', () => {
    const days = read(pattern(TODAY, 1, 1, '.', '.'), TODAY, 1)
    const news = lampNewsOf(computeStreak(days, TODAY), computeStreak(read(days, TODAY, 2), TODAY))
    expect(news).toEqual([{ kind: 'caught', dates: [addDays(TODAY, -1)], days: 4, owed: [] }])
  })

  it('keeps counting what is owed while several days wait', () => {
    const days = read(pattern(TODAY, 1, 1, '.', '.', '.'), TODAY, 1)
    const news = lampNewsOf(computeStreak(days, TODAY), computeStreak(read(days, TODAY, 2), TODAY))
    expect(news).toEqual([
      { kind: 'caught', dates: [addDays(TODAY, -2)], days: 4, owed: [addDays(TODAY, -1)] },
    ])
  })

  it('announces a reserve earned with the seventh day', () => {
    const days = pattern(TODAY, 1, 1, 1, 1, 1, 1, '.')
    const news = lampNewsOf(computeStreak(days, TODAY), computeStreak(read(days, TODAY), TODAY))
    expect(news).toEqual([
      { kind: 'lit', days: 7 },
      { kind: 'reserveEarned', reserves: 1 },
    ])
  })

  it('says nothing for a chapter that changes nothing', () => {
    const days = read(pattern(TODAY, 1, 1), TODAY)
    expect(
      lampNewsOf(computeStreak(days, TODAY), computeStreak(read(days, TODAY, 2), TODAY))
    ).toEqual([])
  })
})

describe('reservesUsedRecently', () => {
  // Seven days earn a reserve; then a missed day, nothing to catch it up.
  const days = pattern(addDays(TODAY, -3), 1, 1, 1, 1, 1, 1, 1)
  const missed = addDays(TODAY, -2)

  it('finds a reserve used at the turn of today', () => {
    const withMissed = { ...days, [addDays(TODAY, -1)]: { kinds: ['read' as const], chapters: 1 } }
    const used = addDays(missed, 3)
    expect(computeStreak(withMissed, TODAY).states[missed]).toBe('pending')
    const streak = computeStreak(withMissed, used)
    expect(streak.states[missed]).toBe('reserve')
    // Used today: still news today and tomorrow, history after.
    expect(reservesUsedRecently(streak, used)).toEqual([missed])
    expect(reservesUsedRecently(streak, addDays(used, 1))).toEqual([missed])
    expect(reservesUsedRecently(streak, addDays(used, 2))).toEqual([])
  })
})

describe('planLampAlerts', () => {
  it('plans an evening for each day the lamp would wait, until it goes out', () => {
    const alerts = planLampAlerts(pattern(addDays(TODAY, -1), 1, 1, 1), TODAY)
    expect(alerts.map(alert => [alert.kind, alert.date])).toEqual([
      ['evening', TODAY],
      ['evening', addDays(TODAY, 1)],
      ['evening', addDays(TODAY, 2)],
    ])
    // The third evening is the last chance for today.
    const last = alerts[2]
    expect(last.kind === 'evening' && last.expiring).toEqual([TODAY])
    expect(last.kind === 'evening' && last.covered).toBe(false)
    expect(last.kind === 'evening' && last.needed).toBe(2)
  })

  it('plans nothing on a held day with nothing owed', () => {
    const alerts = planLampAlerts(pattern(TODAY, 1, 1, 1), TODAY)
    expect(alerts.filter(alert => alert.date === TODAY)).toEqual([])
  })

  it('warns on the last evening of a missed day even once today is held', () => {
    const days = pattern(TODAY, 1, 1, '.', '.', 1)
    const alerts = planLampAlerts(days, TODAY)
    expect(alerts[0]).toMatchObject({
      kind: 'evening',
      date: TODAY,
      expiring: [addDays(TODAY, -2)],
      covered: false,
      needed: 1,
    })
  })

  it('plans the morning a reserve covers a missed day', () => {
    // Seven days earn a reserve; yesterday is missed, and nothing comes after.
    const days = pattern(addDays(TODAY, -1), 1, 1, 1, 1, 1, 1, 1, '.')
    const alerts = planLampAlerts(read(days, TODAY), TODAY)
    expect(alerts).toContainEqual({
      kind: 'reserveUsed',
      date: addDays(TODAY, 2),
      dates: [addDays(TODAY, -1)],
      days: 8,
      reserves: 0,
    })
  })

  it('plans nothing once the lamp is out', () => {
    expect(planLampAlerts(pattern(addDays(TODAY, -5), 1), TODAY)).toEqual([])
  })
})
