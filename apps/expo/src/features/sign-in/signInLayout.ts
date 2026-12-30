/**
 * Where the parts of the sign-in page stand: the scene (Strobi among the reader's cards) above
 * the form, or beside it where the page is wide. Everything follows the page's own size, not the
 * device: beside the workspace sidebar, in a panel or in a sheet, the page is as big as its box.
 */

export type SignInStep = 'welcome' | 'email' | 'forgot' | 'sent' | 'done'

/** Gap around the scene when it stands beside the form. */
export const SCENE_INSET = 12

const clamp = (min: number, value: number, max: number) => Math.max(min, Math.min(value, max))

/** What each step needs under the scene before its real height is known. */
const formHeight = (step: SignInStep, signUp: boolean, choices: number, expired: boolean) => {
  if (step === 'email') return signUp ? 590 : 520
  if (step === 'forgot') return 400
  if (step === 'sent') return 390
  if (step === 'done') return 260
  return 266 + choices * 62 + (expired ? 68 : 0)
}

type Spot = { x: number; y: number; rotate: number }
const SPOTS: Spot[] = [
  { x: 84, y: -98, rotate: 4 },
  { x: -112, y: -58, rotate: -5 },
  { x: -86, y: 104, rotate: 3 },
  { x: 112, y: 74, rotate: -4 },
]
/** Low scene: one card on the left, clear of the way back above it, and no study under it. */
const LOW_SPOTS: Spot[] = [
  { x: 122, y: -66, rotate: 4 },
  { x: -116, y: 40, rotate: -5 },
  { x: -86, y: 104, rotate: 3 },
  { x: 116, y: 78, rotate: -4 },
]

export type CardPlace = Spot & { scale: number; opacity: number }

export const signInLayout = ({
  width,
  height,
  top = 0,
  bottom = 0,
  left = 0,
  right = 0,
  keyboard = 0,
  step,
  signUp = false,
  choices = 3,
  expired = false,
  formContent = 0,
  open = true,
}: {
  width: number
  height: number
  /** Room the status bar, or a sheet's grabber, takes at the top of the page. */
  top?: number
  /** Room the home indicator and the tab bar take at its bottom. */
  bottom?: number
  /** Room a camera takes on its sides. */
  left?: number
  right?: number
  /** Height of the keyboard over the page. */
  keyboard?: number
  step: SignInStep
  signUp?: boolean
  /** How many ways in the first step offers. */
  choices?: number
  expired?: boolean
  /** Height of the step's content once laid out, bottom room included. */
  formContent?: number
  /** Off for the first frame: the cards then spread out from Strobi. */
  open?: boolean
}) => {
  // The scene takes one side once the other holds a form, on a page not taller than wide: an
  // iPhone Duo opened flat is nearly square, and its fold falls between the two.
  const split = width / 2 - right >= 330 && width > height * 0.98
  const done = step === 'done'
  const need = Math.max(formHeight(step, signUp, choices, expired) + bottom, formContent)

  const sceneWidth = split ? Math.round(width * (width > 1000 ? 0.52 : 0.5)) - SCENE_INSET : width
  const lowest = keyboard > 0 ? top + 88 : Math.max(Math.min(170, height * 0.29), top + 100)
  const highest = done ? height * 0.62 : width > 600 ? height * 0.6 : 430
  const sceneHeight = split
    ? height - SCENE_INSET * 2
    : Math.round(clamp(lowest, height - keyboard - need, Math.max(lowest, highest)))

  const safeTop = split ? 0 : top
  const free = sceneHeight - safeTop
  const centerX = split ? sceneWidth / 2 : (left + sceneWidth - right) / 2
  const centerY = safeTop + free / 2 + (split ? 0 : 2)

  const spreadX = clamp(0.8, sceneWidth / 390, 1.75)
  const spreadY = clamp(0.42, free / 330, 1.9)
  const unit = clamp(0.62, Math.min(spreadX, spreadY), 1.4)
  const low = !split && free < 260
  const reach = done ? 0 : !open ? 0.55 : low ? 0.92 : 1
  const cardScale = done ? 0.25 : low ? Math.min(0.74, unit) : unit
  const cards: CardPlace[] = (low ? LOW_SPOTS : SPOTS).map(({ x, y, rotate }, index) => {
    const hidden = done || (low && index === 2) || (free < 110 && index === 3)
    return {
      x: Math.round(x * spreadX * reach),
      y: Math.round(y * spreadY * reach),
      rotate: done ? 0 : rotate,
      scale: cardScale,
      opacity: hidden ? 0 : 1,
    }
  })

  const strobi =
    clamp(70, Math.min(sceneWidth * 0.34, free * (low ? 0.52 : 0.4)), 210) * (done ? 1.15 : 1)

  return {
    split,
    sceneWidth,
    sceneHeight,
    centerX,
    centerY,
    cards,
    strobi: Math.round(strobi),
    roomy: height >= 720,
    wide: width > 600,
    veryWide: split && width > 1000,
  }
}

export type SignInLayout = ReturnType<typeof signInLayout>
