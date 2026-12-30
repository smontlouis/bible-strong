import { getBarLayout, placeBar } from '../layout'

const verses = { colors: 5, marks: 0, actions: 3, studyLabel: 'Étudier', isCoarse: false }

describe('getBarLayout', () => {
  it('shows every color where the reader is wide enough', () => {
    expect(getBarLayout({ ...verses, width: 580 })).toEqual({
      isCompact: false,
      hasStudyLabel: true,
    })
  })

  it('puts the colors behind one button in a narrow tile, then leaves the word out', () => {
    expect(getBarLayout({ ...verses, width: 360 })).toEqual({
      isCompact: true,
      hasStudyLabel: true,
    })
    expect(getBarLayout({ ...verses, width: 290 })).toEqual({
      isCompact: true,
      hasStudyLabel: false,
    })
  })

  it('makes room for the ways to mark words, and for the colors the reader added', () => {
    expect(getBarLayout({ ...verses, width: 430, marks: 3 }).isCompact).toBe(true)
    expect(getBarLayout({ ...verses, width: 430, colors: 9 }).isCompact).toBe(true)
  })
})

describe('placeBar', () => {
  const bounds = { left: 100, right: 900, top: 50, bottom: 850 }
  const column = { left: 210, right: 790 }
  const bar = { bounds, column, width: 400, height: 34, isRightToLeft: false }

  it('stands above the first line, from where it starts', () => {
    expect(placeBar({ ...bar, selection: { start: 300, top: 400, bottom: 470 } })).toEqual({
      left: 300,
      top: 356,
      side: 'above',
      isVisible: true,
    })
  })

  it('stays in the column of text, or in the reader when the column is narrower than it', () => {
    const selection = { start: 700, top: 400, bottom: 470 }
    expect(placeBar({ ...bar, selection }).left).toBe(398)
    expect(placeBar({ ...bar, column: { left: 610, right: 890 }, selection }).left).toBe(492)
  })

  it('ends where a Hebrew line starts', () => {
    const selection = { start: 780, top: 400, bottom: 470 }
    expect(placeBar({ ...bar, isRightToLeft: true, selection }).left).toBe(380)
  })

  it('stays at the top while a long selection is read, then goes under its last line', () => {
    expect(placeBar({ ...bar, selection: { start: 300, top: -200, bottom: 400 } })).toMatchObject({
      top: 58,
      side: 'over',
      isVisible: true,
    })
    expect(placeBar({ ...bar, selection: { start: 300, top: -200, bottom: 120 } })).toMatchObject({
      top: 140,
      side: 'below',
      isVisible: true,
    })
  })

  it('goes under a verse pressed at the top of the reader', () => {
    expect(placeBar({ ...bar, selection: { start: 300, top: 60, bottom: 130 } })).toMatchObject({
      top: 150,
      side: 'below',
    })
  })

  it('leaves with the selection', () => {
    expect(placeBar({ ...bar, selection: { start: 300, top: -200, bottom: 40 } }).isVisible).toBe(
      false
    )
    expect(placeBar({ ...bar, selection: { start: 300, top: 860, bottom: 900 } }).isVisible).toBe(
      false
    )
  })
})
