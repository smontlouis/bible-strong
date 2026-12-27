import { requireOptionalNativeModule } from 'expo-modules-core'

export type AndroidExitReason =
  | 'EXIT_SELF'
  | 'SIGNALED'
  | 'LOW_MEMORY'
  | 'CRASH'
  | 'CRASH_NATIVE'
  | 'ANR'
  | 'INITIALIZATION_FAILURE'
  | 'PERMISSION_CHANGE'
  | 'EXCESSIVE_RESOURCE_USAGE'
  | 'USER_REQUESTED'
  | 'USER_STOPPED'
  | 'DEPENDENCY_DIED'
  | 'OTHER'
  | 'FREEZER'
  | 'PACKAGE_STATE_CHANGE'
  | 'PACKAGE_UPDATED'
  | 'UNKNOWN'

/** One past process of the app, as Android's `ApplicationExitInfo` describes it. */
export type AndroidExit = {
  timestamp: number
  reason: AndroidExitReason
  /** Exit status, or the signal number for `SIGNALED`. */
  status: number
  /** `ActivityManager.RunningAppProcessInfo` importance when it ended: 100 = foreground. */
  importance: number
  pssKb: number
  rssKb: number
  processName: string
  description: string | null
}

export type AndroidExitReport =
  | { supported: false }
  | {
      supported: true
      /** False: a kill for memory may show as `SIGNALED` (signal 9) instead of `LOW_MEMORY`. */
      lowMemoryKillReportSupported: boolean
      deviceTotalMemoryBytes: number
      exits: AndroidExit[]
    }

type BibleStrongExitInfoNativeModule = {
  takeNewExitReasons(): AndroidExitReport
}

// Android only, and absent from binaries built before the module existed.
const nativeModule =
  requireOptionalNativeModule<BibleStrongExitInfoNativeModule>('BibleStrongExitInfo')

/**
 * The app's process exits Android recorded since the last call (API 30+), newest first. Each exit
 * is handed out once: the native side remembers the newest one it returned.
 */
export const takeNewExitReasons = (): AndroidExitReport =>
  nativeModule?.takeNewExitReasons() ?? { supported: false }
