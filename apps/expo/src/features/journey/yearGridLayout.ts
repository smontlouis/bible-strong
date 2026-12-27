// The year of « Série » as numbers: a line per month, a square per day, 31 squares to a line,
// as large as the card allows. Pure: the phone draws it with Skia, the Web with views, from the
// same boxes.

/** Between two squares, across and down: the lines touch as Ma Bible's do. */
export const YEAR_GAP = 2
/** The month's short name, left of its line, and the space after it. */
export const MONTH_LABEL = 30
export const MONTH_GAP = 6
export const MONTH_LABEL_SIZE = 10

export type YearDay = { date: string; x: number; y: number }
export type YearMonth = { month: number; top: number; days: YearDay[] }

export type YearGridLayout = {
  width: number
  height: number
  /** A day's square, stretched so 31 of them end flush with the card. */
  cell: number
  months: YearMonth[]
}

const pad = (value: number) => `${value}`.padStart(2, '0')

export const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

export const layoutYearGrid = (year: number, width: number): YearGridLayout => {
  const left = MONTH_LABEL + MONTH_GAP
  const cell = Math.max(1, (width - left - 30 * YEAR_GAP) / 31)
  const months = Array.from({ length: 12 }, (_, month) => {
    const top = month * (cell + YEAR_GAP)
    return {
      month,
      top,
      days: Array.from({ length: daysInMonth(year, month) }, (_, day) => ({
        date: `${year}-${pad(month + 1)}-${pad(day + 1)}`,
        x: left + day * (cell + YEAR_GAP),
        y: top,
      })),
    }
  })
  return { width, height: 12 * cell + 11 * YEAR_GAP, cell, months }
}
