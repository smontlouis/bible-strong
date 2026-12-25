import { DarkTheme, DefaultTheme } from 'expo-router'
import useCurrentThemeSelector from '~helpers/useCurrentThemeSelector'
import type { Theme } from '~themes'
import { isDarkThemeName } from '~themes/darkThemes'

/**
 * Every screen of the stack stands on the navigation theme's ground, which shows until the screen
 * draws: the app's own, not the light grey React Navigation picks when it is given none.
 */
export const useNavigationTheme = (theme: Theme) => {
  const { theme: themeName } = useCurrentThemeSelector()
  const dark = isDarkThemeName(themeName)
  const base = dark ? DarkTheme : DefaultTheme
  return {
    ...base,
    dark,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.reverse,
      card: theme.colors.reverse,
      text: theme.colors.default,
      border: theme.colors.border,
    },
  }
}
