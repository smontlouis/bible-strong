import { isInReadPassage } from '../readPassage'

const chapter = { book: 19, chapter: 51, verse: 1, version: 'LSG' as const }
const select = (...keys: string[]) => ({
  ...chapter,
  selection: Object.fromEntries(keys.map(key => [key, true as const])),
})

describe('isInReadPassage', () => {
  it('keeps to the chapter read, or to the verses selected in it', () => {
    expect(isInReadPassage(chapter, ['19-50-1', '19-51-7'])).toBe(true)
    expect(isInReadPassage(chapter, ['19-5-1'])).toBe(false)
    expect(isInReadPassage(chapter, [])).toBe(false)
    expect(isInReadPassage(select('19-51-7'), ['19-51-7', '19-51-8'])).toBe(true)
    expect(isInReadPassage(select('19-51-7'), ['19-51-8'])).toBe(false)
  })

  it('finds a verse numbered otherwise in the Bible it is cited from', () => {
    // The title of the Psalm takes two verses in LSG, none in KJV.
    expect(isInReadPassage(select('19-51-3'), ['19-51-1'], 'KJV')).toBe(true)
    expect(isInReadPassage(select('19-51-3'), ['19-51-3'], 'KJV')).toBe(false)
  })
})
