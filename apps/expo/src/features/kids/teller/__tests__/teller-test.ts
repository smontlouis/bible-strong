import { edgeColors } from '../edgeColors'
import { CALM_FACE, faceOf } from '../faces'
import { lipsOf, shapesOf } from '../lips'
import { tellerStage } from '../stage'
import { tellerLine } from '../line'

const said = (word: string, language: string) =>
  shapesOf(word, language)
    .map(([, shape]) => shape)
    .join('')

describe('the storyteller', () => {
  it('says a word as its language writes it', () => {
    expect(said('corbeaux', 'fr')).toBe('COCMO')
    expect(said('eau', 'fr')).toBe('O')
    expect(said('« Dieu', 'fr')).toBe('CIW')
    expect(said('schön', 'de')).toBe('WWC')
    expect(said('time', 'en')).toBe('CAIM')
    expect(said('ciao', 'it')).toBe('WAO')
    // A language without rules of its own still moves her mouth.
    expect(said('mapa', 'xx')).toBe('MAMA')
  })

  it('closes her mouth in a silence, and not between two words that follow', () => {
    const { at, shape } = lipsOf(['Il', 'est', 'là.', '!', 'Oui'], [1, 1.2, 1.5, 1.6, 4], 'fr')
    const open = (second: number) => shape[at.findLastIndex(moment => moment <= second)] !== 0
    expect(open(1.1)).toBe(true)
    expect(open(1.55)).toBe(true)
    expect(open(3)).toBe(false)
    expect(open(4.05)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('takes the face of each direction at the word it comes before', () => {
    const line = tellerLine(
      ['Il rit.', '<sensible>Il</sensible> pleure.'],
      [
        [0.5, 1],
        [3, 3.5],
      ],
      {
        names: ['calm', 'joyful', 'sad'],
        pages: [
          [0, 0, 1, 1],
          [1, 2],
        ],
      },
      'fr'
    )
    expect(line.faceAt).toEqual([0.5, 1, 3.5])
    expect(line.face).toEqual([faceOf('calm'), faceOf('excited'), faceOf('sad')])
    expect(faceOf('never seen')).toBe(CALM_FACE)
  })

  it('keeps her, her sentence and the player on every page', () => {
    for (const [width, height] of [
      [390, 844],
      [820, 1180],
      [1180, 820],
      [844, 390],
      [1440, 860],
    ]) {
      // With the volumes out.
      const player = height < 560 ? 218 : 240
      const { her, paper, said, rise, bar } = tellerStage(
        { width, height },
        { bottom: 0, right: 0, under: 12, player }
      )
      expect(her.top - (paper.floats ? 0 : rise * 0.8)).toBeGreaterThan(0)
      expect(paper.left + paper.width).toBeLessThanOrEqual(width)
      expect(paper.top - rise).toBeGreaterThan(0)
      expect(paper.top - rise + said).toBeLessThanOrEqual(height - bar.bottom - player)
    }
  })

  it('finds the two colours of a painting behind her', () => {
    // As thumbhash's own decoder gives them, but for a few shades.
    for (const [hash, above, below] of [
      ['YhkGHwY/hZnOaIbEbXeph3VoJgyEhIAJ', [151, 169, 148], [165, 147, 88]],
      ['ohkKJwQzeIlfhnZ0eDeXSJeIhwZInGIA', [131, 115, 100], [139, 99, 47]],
    ] as const)
      edgeColors(hash).forEach((color, index) =>
        color.match(/\d+/g)!.forEach((value, channel) => {
          expect(Math.abs(Number(value) - [above, below][index][channel])).toBeLessThan(8)
        })
      )
  })
})
