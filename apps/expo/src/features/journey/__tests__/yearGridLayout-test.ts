import { daysInMonth, layoutYearGrid, MONTH_GAP, MONTH_LABEL, YEAR_GAP } from '../yearGridLayout'

describe('layoutYearGrid', () => {
  const width = 380
  const year = layoutYearGrid(2026, width)

  it('stretches 31 squares after the month’s name so the longest months end flush', () => {
    const january = year.months[0].days
    expect(january).toHaveLength(31)
    expect(january[0].x).toBe(MONTH_LABEL + MONTH_GAP)
    expect(january[30].x + year.cell).toBeCloseTo(width)
    expect(january[1].x - january[0].x).toBeCloseTo(year.cell + YEAR_GAP)
  })

  it('lays the months one under the other, touching as Ma Bible’s lines do', () => {
    expect(year.months).toHaveLength(12)
    expect(year.months[1].top - year.months[0].top).toBeCloseTo(year.cell + YEAR_GAP)
    expect(year.height).toBeCloseTo(12 * year.cell + 11 * YEAR_GAP)
  })

  it('gives each month its days, with their dates', () => {
    expect(year.months.map(month => month.days.length)).toEqual([
      31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
    ])
    expect(year.months[1].days[27]).toMatchObject({ date: '2026-02-28' })
    expect(year.months[11].days[0]).toMatchObject({ date: '2026-12-01', y: year.months[11].top })
    expect(daysInMonth(2028, 1)).toBe(29)
  })
})
