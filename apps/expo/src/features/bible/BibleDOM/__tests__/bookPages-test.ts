import { BOOK_GUTTER, countBookSpreads, getBookGeometry, pagesFor } from '../bookPages'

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

  it('fills an upright screen with one centred page, a screen from the next', () => {
    // iPhone upright: 393 pt wide, a tenth of it on each side.
    const phone = getBookGeometry(393, 196.5, 1)
    expect(phone.columnWidth).toBe(393 - 78)
    expect(phone.paddingLeft).toBeCloseTo(phone.paddingRight)
    expect(phone.stride).toBeCloseTo(393)
    // iPad upright: the line keeps a reading width, the margins take the rest.
    const pad = getBookGeometry(820, 410, 1)
    expect(pad.columnWidth).toBe(620)
    expect(pad.paddingLeft).toBe(100)
    expect(pad.stride).toBe(820)
  })

  it('widens the margins at the screen side, the gutter still on the fold', () => {
    const narrow = getBookGeometry(951, 475.5, 2, 12)
    const wide = getBookGeometry(951, 475.5, 2, 64)
    expect(wide.columnWidth).toBe(narrow.columnWidth - 52)
    expect(wide.paddingLeft + wide.columnWidth + BOOK_GUTTER / 2).toBeCloseTo(475.5)
    // Upright, the margins shorten the line once it no longer fits the reading width.
    const phone = getBookGeometry(393, 196.5, 1, 64)
    expect(phone.columnWidth).toBe(393 - 128)
  })

  it('keeps each page of a spread to a reading width on a wide screen', () => {
    // A browser in full screen: 1920 px wide.
    const geometry = getBookGeometry(1920, 960)
    expect(geometry.columnWidth).toBe(620)
    expect(geometry.gap).toBe(BOOK_GUTTER)
    expect(geometry.paddingLeft).toBeCloseTo(geometry.paddingRight)
    expect(geometry.paddingLeft + geometry.columnWidth + BOOK_GUTTER / 2).toBeCloseTo(960)
  })

  it('keeps an upright page clear of a column on one side only', () => {
    // iPhone Duo open upright: 466 pt wide, the status bar's column takes the right 84 pt.
    const geometry = getBookGeometry(466, 233, 1, 12, { left: 0, right: 84 })
    expect(geometry.columnWidth).toBe(466 - 12 - 96)
    expect(geometry.paddingLeft).toBe(12)
    expect(geometry.paddingRight).toBe(96)
    expect(geometry.stride).toBe(466)
  })

  it("leaves Books' margins: a tenth of a page, within bounds", () => {
    // Folded iPhone Duo: 466 pt wide, one page.
    expect(getBookGeometry(466, 233, 1).paddingLeft).toBe(47)
    // Open iPhone Duo on its side: each page about 475 pt wide.
    const open = getBookGeometry(951, 475.5)
    expect(open.paddingLeft).toBeCloseTo(475.5 - BOOK_GUTTER / 2 - open.columnWidth)
    expect(open.columnWidth).toBe(475.5 - BOOK_GUTTER / 2 - 48)
    // A wide screen keeps 60 pt at most.
    expect(getBookGeometry(1600, 800, 1).paddingLeft).toBeGreaterThanOrEqual(60)
  })

  it('lays two pages side by side on a large screen on its side only', () => {
    expect(pagesFor(951, 700)).toBe(2) // iPhone Duo open flat
    expect(pagesFor(1180, 820)).toBe(2) // iPad on its side
    expect(pagesFor(678, 466)).toBe(1) // folded iPhone Duo on its side
    expect(pagesFor(852, 393)).toBe(1) // iPhone on its side
    expect(pagesFor(466, 678)).toBe(1) // upright
  })

  it('counts one page per spread upright', () => {
    const geometry = getBookGeometry(393, 196.5, 1)
    expect(countBookSpreads(393, geometry)).toBe(1)
    expect(countBookSpreads(3 * 393, geometry)).toBe(3)
  })
})
