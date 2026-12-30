/** A face, in points of the portrait and in degrees, away from the one at rest. */
export type Face = {
  /** From -1, the corners of the mouth down, to 1. */
  smile: number
  /** The brows: how high, how much higher the left one, and how far they frown (minus: worry). */
  brows: number
  lifted: number
  frown: number
  eyes: number
  tilt: number
  /** How much nearer the head comes. */
  near: number
}

const CALM: Face = { smile: 0.6, brows: 0, lifted: 0, frown: 0, eyes: 1, tilt: 0, near: 0 }
const face = (change: Partial<Face>): Face => ({ ...CALM, ...change })

/** The directions the voices are given, in English in every language, and the face of each. */
const FACES = {
  calm: CALM,
  serious: face({ smile: -0.12, brows: -7, frown: 7, eyes: 0.93 }),
  playfully: face({ smile: 1, brows: 7, lifted: 9, tilt: 4, eyes: 1.03 }),
  quietly: face({ smile: 0.35, brows: 5, frown: -5, eyes: 0.86, tilt: -3, near: 0.03 }),
  softly: face({ smile: 0.55, brows: 4, frown: -4, eyes: 0.92, tilt: -3 }),
  warmly: face({ smile: 0.95, brows: 5, frown: -3, tilt: -4 }),
  curious: face({ smile: 0.4, brows: 9, lifted: 13, tilt: 6, eyes: 1.08 }),
  excited: face({ smile: 1, brows: 15, eyes: 1.14, near: 0.02 }),
  amazed: face({ smile: 0.25, brows: 22, eyes: 1.24, near: -0.015 }),
  sad: face({ smile: -0.6, brows: -1, frown: -13, eyes: 0.88, tilt: -4 }),
  annoyed: face({ smile: -0.35, brows: -9, frown: 10, eyes: 0.9, tilt: 3 }),
  nervously: face({ smile: -0.25, brows: 8, frown: -9, eyes: 1.1, tilt: -2 }),
  mysteriously: face({ smile: 0.45, brows: 4, lifted: 14, eyes: 0.88, tilt: 5, near: 0.03 }),
} as const satisfies Record<string, Face>

const LIKE: Record<string, keyof typeof FACES> = {
  gently: 'softly',
  whispers: 'quietly',
  joyful: 'excited',
  delighted: 'excited',
  relieved: 'warmly',
  mischievously: 'playfully',
  worried: 'nervously',
  alarmed: 'nervously',
  confused: 'curious',
  firmly: 'serious',
  'focused, with determination': 'serious',
  angry: 'annoyed',
  tired: 'sad',
  crying: 'sad',
}

const NAMES = Object.keys(FACES)
export const FACE_LIST: Face[] = Object.values(FACES)
export const CALM_FACE = 0
/** The faces that look around rather than ahead: up, down. */
export const CURIOUS = NAMES.indexOf('curious')
export const SAD = NAMES.indexOf('sad')
/** Those whose eyes laugh as they come. */
export const LAUGHING = ['warmly', 'playfully'].map(name => NAMES.indexOf(name))

/** The place in FACE_LIST of a direction; one never seen leaves her calm. */
export const faceOf = (direction: string) =>
  Math.max(CALM_FACE, NAMES.indexOf(LIKE[direction] ?? direction))
