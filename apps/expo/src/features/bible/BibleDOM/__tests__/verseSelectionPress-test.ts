import { getPressedVerses } from '../verseSelectionPress'

const chapter = ['1-1-1', '1-1-2', '1-1-3', '1-1-4', '1-1-5']
const selection = (...keys: string[]) => ({
  selectedVerses: Object.fromEntries(keys.map(key => [key, true])),
  selectedVersesVersion: 'LSG',
})
const verse = (verseKey: string, version = 'LSG') => ({ verseKey, version })

describe('getPressedVerses', () => {
  it('leaves the verse pressed alone in the selection', () => {
    const pressed = getPressedVerses(
      'alone',
      verse('1-1-2'),
      selection('1-1-2', '1-1-4'),
      chapter,
      undefined
    )
    expect(pressed).toEqual(['1-1-2'])
  })

  it('unselects the only verse selected, in its version', () => {
    const one = selection('1-1-2')
    expect(getPressedVerses('alone', verse('1-1-2'), one, chapter, '1-1-2')).toBeUndefined()
    expect(getPressedVerses('alone', verse('1-1-2', 'KJV'), one, chapter, '1-1-2')).toEqual([
      '1-1-2',
    ])
  })

  it('selects every verse from the one pressed before, either way', () => {
    const first = getPressedVerses('range', verse('1-1-5'), selection('1-1-3'), chapter, '1-1-3')
    expect(first).toEqual(['1-1-3', '1-1-4', '1-1-5'])
    const second = getPressedVerses('range', verse('1-1-1'), selection(...first!), chapter, '1-1-3')
    expect(second).toEqual(['1-1-2', '1-1-3', '1-1-1'])
  })

  it('starts from the first verse selected without a verse pressed before', () => {
    expect(
      getPressedVerses('range', verse('1-1-4'), selection('1-1-2', '1-1-3'), chapter, '1-1-5')
    ).toEqual(['1-1-2', '1-1-3', '1-1-4'])
  })

  it('only selects or unselects the verse otherwise', () => {
    const some = selection('1-1-1')
    expect(getPressedVerses('range', verse('1-1-3'), selection(), chapter, '1-1-1')).toBeUndefined()
    expect(getPressedVerses('several', verse('1-1-3'), some, chapter, '1-1-1')).toBeUndefined()
    expect(getPressedVerses(undefined, verse('1-1-3'), some, chapter, '1-1-1')).toBeUndefined()
  })
})
