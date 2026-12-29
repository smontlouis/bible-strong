import { RATE } from './sound'

/** A filter of the second order: what comes in, then what went out. */
type Filter = [b0: number, b1: number, b2: number, a1: number, a2: number]

/** How the ear weighs a sound, at 48 kHz (ITU-R BS.1770). */
const EAR: Filter[] = [
  [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
  [1, -2, 1, -1.99004745483398, 0.99007225036621],
]

/** The loudness of a voice in LUFS, its silences left out, as `ffmpeg` measures it in the workshop. */
export const loudnessOf = (samples: Float32Array) => {
  const step = RATE / 10
  const powers = new Float64Array(Math.floor(samples.length / step))
  const memory = EAR.map(() => [0, 0])
  for (let at = 0; at < powers.length * step; at += 1) {
    let value = samples[at]
    for (let one = 0; one < EAR.length; one += 1) {
      const [b0, b1, b2, a1, a2] = EAR[one]
      const kept = memory[one]
      const out = b0 * value + kept[0]
      kept[0] = b1 * value - a1 * out + kept[1]
      kept[1] = b2 * value - a2 * out
      value = out
    }
    powers[Math.floor(at / step)] += value ** 2 / step
  }
  // Blocks of 0.4 second, one every tenth.
  const blocks = Array.from(
    { length: Math.max(0, powers.length - 3) },
    (_, at) => (powers[at] + powers[at + 1] + powers[at + 2] + powers[at + 3]) / 4
  )
  const level = (power: number) => -0.691 + 10 * Math.log10(power)
  const mean = (some: number[]) => some.reduce((total, one) => total + one, 0) / some.length
  const loud = blocks.filter(power => level(power) > -70)
  const limit = level(mean(loud)) - 10
  return level(mean(loud.filter(power => level(power) > limit)))
}
