import Color from 'color'
import type { Theme } from '~themes'
import { useTheme } from '~themes/ThemeProvider'

/**
 * Colours of the sign-in scene, drawn from the theme. Some themes tint with a see-through accent:
 * the scene lays it on the page first, so that the cards over it stay opaque.
 */
export const signInPalette = ({ colors }: Pick<Theme, 'colors'>) => {
  const canvas = Color(colors.canvas)
  const dark = canvas.isDark()
  const accent = Color(colors.lightPrimary)
  const primary = Color(colors.primary)
  const laid = canvas.mix(accent.alpha(1), accent.alpha())
  const tint = dark ? laid : laid.mix(primary, 0.05)
  return {
    dark,
    tint: tint.rgb().string(),
    // On a dark scene a card is lighter than the tint: the page's own surfaces would sink into it.
    card: dark ? tint.mix(Color('white'), 0.12).rgb().string() : colors.surface,
    ring: primary.alpha(0.36).rgb().string(),
    ringFaint: primary.alpha(0.18).rgb().string(),
    highlight: Color(colors.secondary)
      .alpha(dark ? 0.3 : 0.32)
      .rgb()
      .string(),
    /** The brand red is too deep for small text on a dark page. */
    danger: dark ? colors.color2 : colors.quart,
  }
}

export const useSignInPalette = () => signInPalette(useTheme())
