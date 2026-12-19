// surface-allow: the halo of a reference set in the text, the design system's shadow-reference
import { isDarkTheme } from './utils'

/**
 * The halo of a reference set in the text: `shadow-reference` in design-system/project/tokens.json,
 * the only shadow of the reading pages. Spread into the style of a chip set in a verse. On paper
 * the chip has no ground, nor what it holds: a dark theme's would print as a dark block.
 */
export const referenceHalo = (theme: string) => ({
  boxShadow: isDarkTheme(theme)
    ? '0 0 10px 0 rgba(255, 255, 255, 0.12)'
    : '0 0 10px 0 rgba(0, 0, 0, 0.16)',
  '@media print': {
    '&, & *': {
      backgroundColor: 'transparent !important',
      boxShadow: 'none !important',
    },
  },
})
