import { computeJourney } from '../journey'
import { addDays } from '../streak'

const TODAY = '2026-12-12'

describe('the fake journeys', () => {
  it('draws a faithful reader whose lamp waits for today', () => {
    const { streak, chapters } = computeJourney('faithful', TODAY, [])
    expect(streak.status).toBe('waiting')
    expect(streak.states[addDays(TODAY, -5)]).toBe('reserve')
    expect(streak.states[addDays(TODAY, -2)]).toBe('caught')
    expect(streak.record).toBeGreaterThanOrEqual(41)
    expect(Object.keys(chapters).length).toBeGreaterThan(250)
  })

  it('lights the lamp with today first chapter', () => {
    expect(computeJourney('faithful', TODAY, ['43-4']).streak.status).toBe('lit')
  })

  it('asks the catch-up reader for two chapters today', () => {
    const before = computeJourney('catchUp', TODAY, [])
    expect(before.streak.catchUp).toHaveLength(1)
    const after = computeJourney('catchUp', TODAY, ['43-4', '43-5'])
    expect(after.streak.catchUp).toHaveLength(0)
    expect(after.streak.current).toBe(before.streak.current + 2)
  })

  it('asks the reader with two days to catch up for three things today', () => {
    const before = computeJourney('catchUpTwo', TODAY, [])
    expect(before.streak.status).toBe('waiting')
    expect(before.streak.catchUp).toHaveLength(2)
    const after = computeJourney('catchUpTwo', TODAY, ['43-4', '43-5', '43-6'])
    expect(after.streak.catchUp).toHaveLength(0)
    expect(after.streak.current).toBe(before.streak.current + 3)
  })

  it('shows a lamp gone out, record kept', () => {
    const { streak } = computeJourney('out', TODAY, [])
    expect(streak.status).toBe('out')
    expect(streak.record).toBeGreaterThan(0)
  })

  it('starts a beginner with two days', () => {
    const { streak, families } = computeJourney('beginner', TODAY, [])
    expect(streak.current).toBe(2)
    expect(families.find(family => family.id === 'read')?.count).toBe(2)
  })
})
