import { getMonthDays, shiftMonth } from '../MonthGrid'

jest.mock('~common/Link', () => 'Link')
jest.mock('../Box', () => 'Box')
jest.mock('../Text', () => 'Text')
jest.mock('../Icon', () => ({ FeatherIcon: 'FeatherIcon' }))

describe('getMonthDays', () => {
  it('fills whole weeks with the days around the month', () => {
    const days = getMonthDays('2026-12', false)

    expect(days).toHaveLength(35)
    expect(days[0]).toBe('2026-11-30')
    expect(days[34]).toBe('2027-01-03')
  })

  it('starts on Sunday where weeks do', () => {
    const days = getMonthDays('2026-12', true)

    expect(days[0]).toBe('2026-11-29')
    expect(days.length % 7).toBe(0)
  })
})

it('goes from a month to another across years', () => {
  expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  expect(shiftMonth('2026-01', -1)).toBe('2025-12')
})
