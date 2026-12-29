import { isRightToLeftText } from '../textDirection'

describe('isRightToLeftText', () => {
  it('reads the Hebrew Bible from right to left', () => {
    expect(isRightToLeftText('BHS', 12)).toBe(true)
    expect(isRightToLeftText('BHG', '12')).toBe(true)
  })

  it('reads the Greek New Testament and translations from left to right', () => {
    expect(isRightToLeftText('BHG', 40)).toBe(false)
    expect(isRightToLeftText('LSG', 12)).toBe(false)
  })

  it('reads the transliteration alone from left to right', () => {
    expect(isRightToLeftText('BHG', 12, 'transliteration')).toBe(false)
    expect(isRightToLeftText('BHG', 12, 'interlinear')).toBe(true)
  })
})
