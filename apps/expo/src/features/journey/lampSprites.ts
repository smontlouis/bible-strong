import type { LampStatus } from './streak'

/**
 * The painted lamp of « Série », one sprite sheet per state: eight square frames side by side,
 * played in a loop at ten frames a second. Made with MiniMax H3 from the painted stills (see
 * assets/images/journey-lamp/README.md).
 */
export const LAMP_SHEETS: Record<LampStatus, number> = {
  lit: require('~assets/images/journey-lamp/lamp-lit.webp'),
  waiting: require('~assets/images/journey-lamp/lamp-waiting.webp'),
  out: require('~assets/images/journey-lamp/lamp-out.webp'),
}
export const LAMP_FRAMES = 8
export const LAMP_FPS = 10
