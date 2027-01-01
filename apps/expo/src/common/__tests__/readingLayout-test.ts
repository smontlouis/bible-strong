import { getRoomyParallelColumns, READING_TEXT_MAX_WIDTH } from '../readingLayout'

const columns = (pageWidth: number, columnCount: number, windowWidth = 1800) => {
  const layout = getRoomyParallelColumns({ windowWidth, pageWidth, columnCount })
  return layout && { ...layout, text: layout.width - 2 * layout.padding }
}

describe('getRoomyParallelColumns', () => {
  it.each([2, 3, 4, 5, 6])(
    'gives each of %d versions the width of a chapter alone when they fit',
    columnCount => {
      expect(columns(columnCount * 612 + 30, columnCount)?.text).toBe(READING_TEXT_MAX_WIDTH)
      expect(columns(6000, columnCount)?.text).toBe(READING_TEXT_MAX_WIDTH)
    }
  )

  it('shares the page between columns that do not all fit at that width', () => {
    expect(columns(1530, 3)).toEqual({ width: 500, padding: 16, text: 468 })
    expect(columns(1130, 4)).toEqual({ width: 275, padding: 8, text: 259 })
  })

  it('scrolls readable columns once sharing the page would squeeze them', () => {
    expect(columns(1130, 6)?.width).toBe(340)
  })

  it('leaves a narrow page and a phone to the layout of small screens', () => {
    expect(columns(500, 2)).toBeUndefined()
    expect(columns(700, 2, 700)).toBeUndefined()
  })
})
