import { formatTtsSpeed, normalizeTtsSpeed } from '../ttsSpeed'

describe('ttsSpeed', () => {
  it('snaps a slider value to the 0.05 grid without floating point noise', () => {
    expect(normalizeTtsSpeed(0.8500000001)).toBe(0.85)
    expect(normalizeTtsSpeed(0.87)).toBe(0.85)
    expect(normalizeTtsSpeed(0.88)).toBe(0.9)
    expect(normalizeTtsSpeed(0.75 + 0.05 + 0.05)).toBe(0.85)
  })

  it('stays within 0.5 and 2', () => {
    expect(normalizeTtsSpeed(3)).toBe(2)
    expect(normalizeTtsSpeed(0.1)).toBe(0.5)
  })

  it('falls back to 1 when the stored speed is not a number', () => {
    expect(normalizeTtsSpeed(Number.NaN)).toBe(1)
  })

  it('formats the speed for the player', () => {
    expect(formatTtsSpeed(0.85)).toBe('x0.85')
    expect(formatTtsSpeed(1)).toBe('x1')
  })
})
