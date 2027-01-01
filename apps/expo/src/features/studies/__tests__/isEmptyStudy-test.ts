import { isEmptyStudy } from '../isEmptyStudy'

describe('isEmptyStudy', () => {
  it('is empty when just created, or with nothing but blank lines', () => {
    expect(isEmptyStudy(null as never)).toBe(true)
    expect(isEmptyStudy(undefined)).toBe(true)
    expect(isEmptyStudy({ ops: [{ insert: '\n \n' }] } as never)).toBe(true)
  })

  it('is not empty with a word, or with a verse alone', () => {
    expect(isEmptyStudy({ ops: [{ insert: 'Un\n' }] } as never)).toBe(false)
    expect(
      isEmptyStudy({ ops: [{ insert: { 'block-verse': {} } }, { insert: '\n' }] } as never)
    ).toBe(false)
  })
})
