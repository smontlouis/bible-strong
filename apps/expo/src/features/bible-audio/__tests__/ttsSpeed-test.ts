import { formatTtsSpeed, normalizeTtsSpeed, stepTtsSpeed } from '../ttsSpeed'

describe('ttsSpeed', () => {
  it('moves by steps of 0.05 without floating point noise', () => {
    expect(stepTtsSpeed(0.75, 1)).toBe(0.8)
    expect(stepTtsSpeed(0.8, 1)).toBe(0.85)
    expect(stepTtsSpeed(1, -1)).toBe(0.95)
    expect(stepTtsSpeed(1.1, 1)).toBe(1.15)
  })

  it('stays within 0.5 and 2', () => {
    expect(stepTtsSpeed(0.5, -1)).toBe(0.5)
    expect(stepTtsSpeed(2, 1)).toBe(2)
    expect(normalizeTtsSpeed(3)).toBe(2)
    expect(normalizeTtsSpeed(0.1)).toBe(0.5)
  })

  it('snaps a stored speed to the grid and falls back to 1 when it is not a number', () => {
    expect(normalizeTtsSpeed(0.8700000001)).toBe(0.85)
    expect(normalizeTtsSpeed(Number.NaN)).toBe(1)
  })

  it('formats the speed for the player', () => {
    expect(formatTtsSpeed(0.85)).toBe('x0.85')
    expect(formatTtsSpeed(1)).toBe('x1')
  })
})
