import { cutParts, placedLines, stretches } from '../sentenceBars'

describe('the light behind a sentence', () => {
  const text = 'Il prie une statue. Un jour, un homme entre.'
  const line = (words: string, y: number) => ({ text: words, x: 0, y, height: 30 })

  it('finds the lines again, with or without the spaces they were broken at', () => {
    const wanted = [
      { from: 0, to: 11, x: 0, y: 0, height: 30 },
      { from: 12, to: 28, x: 0, y: 30, height: 30 },
      { from: 29, to: 44, x: 0, y: 60, height: 30 },
    ]
    const words = ['Il prie une', 'statue. Un jour,', 'un homme entre.']
    expect(
      placedLines(
        text,
        words.map((word, index) => line(word, index * 30))
      )
    ).toEqual(wanted)
    expect(
      placedLines(
        text,
        words.map((word, index) => line(`${word} `, index * 30))
      )
    ).toEqual(wanted)
  })

  it('cuts the lines where the sentence is', () => {
    const lines = placedLines(text, [
      line('Il prie une ', 0),
      line('statue. Un jour, un homme entre.', 30),
    ])
    expect(stretches(lines, [0, 19]).map(({ start, end }) => [start, end])).toEqual([
      [0, 11],
      [12, 19],
    ])
    expect(stretches(lines, [20, 44]).map(({ start, end }) => [start, end])).toEqual([[20, 44]])
    expect(stretches(lines, [0, 0])).toEqual([])
  })

  it('keeps the names within a stretch', () => {
    const parts = [{ text: 'Voici ' }, { text: 'Élie' }, { text: ', un prophète.' }]
    expect(cutParts(parts, 2, 8).map(part => part.text)).toEqual(['ici ', 'Él'])
  })
})
