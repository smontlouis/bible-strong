import { requireOptionalNativeModule } from 'expo-modules-core'

type StatusBarStyle = 'light' | 'dark' | 'default'

type BibleStrongStatusBarNativeModule = {
  setHidden(hidden: boolean): void
  setStyle(style: StatusBarStyle): void
}

// iOS only. Absent on Android, on the Web, in tests, and on binaries built before the module.
const nativeModule =
  requireOptionalNativeModule<BibleStrongStatusBarNativeModule>('BibleStrongStatusBar')

/** Whether this binary has the module. Binaries of runtime 28.3 do not. */
export const hasStatusBarModule = Boolean(nativeModule)

/** Hides or shows the iOS status bar. A no-op where the module is absent. */
export const setStatusBarHidden = (hidden: boolean) => nativeModule?.setHidden(hidden)

/** Light text over a dark app, dark text over a light one. A no-op where the module is absent. */
export const setStatusBarStyle = (style: StatusBarStyle) => nativeModule?.setStyle(style)
