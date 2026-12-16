import { Platform } from 'react-native'
import type { CurrentTheme } from '~common/types'

const DARK_THEMES: CurrentTheme[] = ['mauve', 'dark', 'night', 'black']

/** Light text over the dark themes, dark text over the others. */
export const statusBarStyleForTheme = (theme: CurrentTheme) =>
  DARK_THEMES.includes(theme) ? ('light' as const) : ('dark' as const)

/**
 * iOS draws the status bar from the screens' view controllers
 * (UIViewControllerBasedStatusBarAppearance): an app built on UIScene ignores the
 * application-wide calls that SystemBars and React Native's StatusBar make. The native stack
 * gives each screen the bar's style, and hides it in reading mode. Android keeps SystemBars.
 */
export const iosStatusBarOptions = (theme: CurrentTheme, hidden: boolean) =>
  Platform.OS === 'ios'
    ? {
        statusBarStyle: statusBarStyleForTheme(theme),
        statusBarHidden: hidden,
        statusBarAnimation: 'fade' as const,
      }
    : {}
