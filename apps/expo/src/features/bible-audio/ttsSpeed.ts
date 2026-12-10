/** The slowest and fastest reading speeds offered for the synthesized voice. */
export const TTS_SPEED_MIN = 0.5
export const TTS_SPEED_MAX = 2
/** One tap on « slower » or « faster » moves the speed by this much. */
export const TTS_SPEED_STEP = 0.05
/** The speeds offered as one-tap shortcuts. */
export const TTS_SPEED_PRESETS = [0.5, 0.75, 1, 1.5, 2]

/** Keeps a speed within the range, on the grid of steps, free of floating point noise. */
export const normalizeTtsSpeed = (speed: number) => {
  if (!Number.isFinite(speed)) return 1
  const clamped = Math.min(TTS_SPEED_MAX, Math.max(TTS_SPEED_MIN, speed))
  const stepsPerUnit = Math.round(1 / TTS_SPEED_STEP)
  return Math.round(clamped * stepsPerUnit) / stepsPerUnit
}

/** The speed one step slower (`direction` -1) or faster (1) than `speed`. */
export const stepTtsSpeed = (speed: number, direction: 1 | -1) =>
  normalizeTtsSpeed(normalizeTtsSpeed(speed) + direction * TTS_SPEED_STEP)

/** The speed as the player shows it, such as « x0.85 ». */
export const formatTtsSpeed = (speed: number) => `x${normalizeTtsSpeed(speed)}`
