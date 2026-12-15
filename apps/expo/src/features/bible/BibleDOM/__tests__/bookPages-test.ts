import { BOOK_GUTTER, countBookSpreads, getBookGeometry } from '../bookPages'

describe('book pages', () => {
  it('centres the gutter on the fold, even off the page middle', () => {
    // iPhone Duo half open in landscape: 951 pt wide, the camera column takes the right 84 pt.
    const geometry = getBookGeometry(951, 475.5)
    const gutterMiddle = geometry.paddingLeft + geometry.columnWidth + BOOK_GUTTER / 2
    expect(gutterMiddle).toBeCloseTo(475.5)
    expect(
      geometry.paddingLeft + 2 * geometry.columnWidth + BOOK_GUTTER + geometry.paddingRight
    ).toBeCloseTo(951)
    expect(geometry.stride).toBe(2 * (geometry.columnWidth + BOOK_GUTTER))
  })

  it('keeps the same margin on both sides when the fold is the middle', () => {
    const geometry = getBookGeometry(900, 450)
    expect(geometry.paddingLeft).toBeCloseTo(geometry.paddingRight)
  })

  it('counts spreads from the columns the chapter overflows into', () => {
    const geometry = getBookGeometry(900, 450)
    const pitch = geometry.columnWidth + BOOK_GUTTER
    const widthOf = (columns: number) =>
      geometry.paddingLeft + columns * pitch - BOOK_GUTTER + geometry.paddingRight
    expect(countBookSpreads(900, geometry)).toBe(1)
    expect(countBookSpreads(widthOf(3), geometry)).toBe(2)
    expect(countBookSpreads(widthOf(4), geometry)).toBe(2)
    expect(countBookSpreads(widthOf(5), geometry)).toBe(3)
  })
})
