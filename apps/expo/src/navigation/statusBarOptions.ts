import type { CurrentTheme } from '~common/types'

const DARK_THEMES: CurrentTheme[] = ['mauve', 'dark', 'night', 'black']

/** Light text over the dark themes, dark text over the others. */
export const statusBarStyleForTheme = (theme: CurrentTheme) =>
  DARK_THEMES.includes(theme) ? ('light' as const) : ('dark' as const)
