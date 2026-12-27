import { getAudioVerse } from '../audioVerse'

const verses = [
  { verse: 1, words: 10 },
  { verse: 2, words: 30 },
  { verse: 3, words: 60 },
]

describe('getAudioVerse', () => {
  it('takes the verse the device’s voice reads', () => {
    expect(getAudioVerse({ kind: 'verses', index: 1, count: 3, verse: 2 }, verses)).toBe(2)
  })

  it('places a recording by the share of words heard', () => {
    const at = (position: number) =>
      getAudioVerse({ kind: 'time', position, duration: 100 }, verses)
    expect(at(0)).toBe(1)
    expect(at(9)).toBe(1)
    expect(at(10)).toBe(2)
    expect(at(39)).toBe(2)
    expect(at(40)).toBe(3)
    expect(at(100)).toBe(3)
  })

  it('says nothing without a duration or verses', () => {
    expect(getAudioVerse({ kind: 'time', position: 3, duration: 0 }, verses)).toBeUndefined()
    expect(getAudioVerse(null, verses)).toBeUndefined()
    expect(getAudioVerse({ kind: 'verses', index: 0, count: 1, verse: 1 }, [])).toBeUndefined()
  })
})
