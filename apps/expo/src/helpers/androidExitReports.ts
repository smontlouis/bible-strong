import * as Sentry from '@sentry/react-native'
import {
  takeNewExitReasons,
  type AndroidExit,
  type AndroidExitReason,
  type AndroidExitReport,
} from '../../modules/bible-strong-exit-info'
import { appLogger } from '~helpers/agentObservability'

// `ActivityManager.RunningAppProcessInfo` importances: below cached (400), the reader saw or heard
// the app when it ended. A cached process killed in the background is Android's normal life.
const IMPORTANCE_PERCEPTIBLE = 230

const importanceLabel = (importance: number) => {
  if (importance <= 100) return 'foreground'
  if (importance <= 125) return 'foreground_service'
  if (importance <= 200) return 'visible'
  if (importance <= IMPORTANCE_PERCEPTIBLE) return 'perceptible'
  return 'background'
}

// Sentry already reports these itself (in process, or from the exit info at the next launch).
const reportedBySentry: readonly AndroidExitReason[] = ['CRASH', 'CRASH_NATIVE', 'ANR']

// The reader, Android or an update ended the app on purpose.
const expectedExits: readonly AndroidExitReason[] = [
  'EXIT_SELF',
  'USER_REQUESTED',
  'USER_STOPPED',
  'PERMISSION_CHANGE',
  'PACKAGE_STATE_CHANGE',
  'PACKAGE_UPDATED',
]

/**
 * The exits that Sentry never sees and that the reader noticed: the system killed the app (for
 * memory, frozen, resources) while it was on screen or audible.
 */
export const getUnreportedVisibleExits = (report: AndroidExitReport): AndroidExit[] =>
  report.supported
    ? report.exits.filter(
        exit =>
          exit.importance <= IMPORTANCE_PERCEPTIBLE &&
          !reportedBySentry.includes(exit.reason) &&
          !expectedExits.includes(exit.reason)
      )
    : []

const toMegabytes = (kilobytes: number) => Math.round(kilobytes / 1024)

/**
 * Reports to Sentry how the app's last processes ended when Android, not a crash, ended them in
 * front of the reader (#684): these closures otherwise leave no trace. One issue per reason.
 */
export const reportPreviousAndroidExits = (now = Date.now()) => {
  let report: AndroidExitReport
  try {
    report = takeNewExitReasons()
  } catch (error) {
    appLogger.warn('startup', 'android_exit.read_failed', { message: String(error) })
    return
  }
  if (!report.supported) return

  const allExits = report.exits.map(exit => ({
    reason: exit.reason,
    importance: importanceLabel(exit.importance),
  }))
  if (allExits.length) appLogger.info('startup', 'android_exit.previous', { exits: allExits })

  getUnreportedVisibleExits(report).forEach(exit => {
    const errorCode = `ANDROID_EXIT_${exit.reason}`
    const error = new Error(`${errorCode}: ${exit.description ?? 'no description'}`)
    error.name = 'AndroidProcessExit'
    try {
      Sentry.withScope(scope => {
        scope.setLevel('error')
        scope.setTag('diagnostic.area', 'startup')
        scope.setTag('diagnostic.event', 'android_exit.unreported')
        scope.setTag('diagnostic.error_code', errorCode)
        scope.setTag('android_exit.reason', exit.reason)
        scope.setTag('android_exit.importance', importanceLabel(exit.importance))
        scope.setTag(
          'android_exit.lmk_report_supported',
          String(report.lowMemoryKillReportSupported)
        )
        scope.setContext('android_exit', {
          reason: exit.reason,
          status: exit.status,
          importance: exit.importance,
          description: exit.description,
          processName: exit.processName,
          exitedAt: new Date(exit.timestamp).toISOString(),
          minutesSinceExit: Math.round((now - exit.timestamp) / 60_000),
          pssMb: toMegabytes(exit.pssKb),
          rssMb: toMegabytes(exit.rssKb),
          deviceTotalMemoryMb: Math.round(report.deviceTotalMemoryBytes / 1024 / 1024),
          lowMemoryKillReportSupported: report.lowMemoryKillReportSupported,
        })
        Sentry.captureException(error)
      })
    } catch {}
  })
}
