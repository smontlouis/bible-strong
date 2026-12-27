import type { AndroidExit } from '../../../modules/bible-strong-exit-info'
import { getUnreportedVisibleExits, reportPreviousAndroidExits } from '../androidExitReports'

// jest.mock calls are hoisted above the imports.

const mockTakeNewExitReasons = jest.fn()
jest.mock('../../../modules/bible-strong-exit-info', () => ({
  takeNewExitReasons: () => mockTakeNewExitReasons(),
}))

const mockCaptureException = jest.fn()
const mockScope = { setLevel: jest.fn(), setTag: jest.fn(), setContext: jest.fn() }
jest.mock('@sentry/react-native', () => ({
  withScope: (callback: (scope: typeof mockScope) => void) => callback(mockScope),
  captureException: (error: Error) => mockCaptureException(error),
  addBreadcrumb: jest.fn(),
}))

const exit = (overrides: Partial<AndroidExit>): AndroidExit => ({
  timestamp: Date.parse('2026-12-27T08:00:00Z'),
  reason: 'LOW_MEMORY',
  status: 0,
  importance: 100,
  pssKb: 512_000,
  rssKb: 640_000,
  processName: 'com.smontlouis.biblestrong',
  description: 'lmk',
  ...overrides,
})

const report = (exits: AndroidExit[]) => ({
  supported: true as const,
  lowMemoryKillReportSupported: true,
  deviceTotalMemoryBytes: 4 * 1024 ** 3,
  exits,
})

describe('getUnreportedVisibleExits', () => {
  it('keeps kills by the system while the app was in front of the reader', () => {
    const exits = [
      exit({ reason: 'LOW_MEMORY', importance: 100 }),
      exit({ reason: 'SIGNALED', status: 9, importance: 200 }),
      exit({ reason: 'FREEZER', importance: 230 }),
    ]
    expect(getUnreportedVisibleExits(report(exits))).toEqual(exits)
  })

  it('leaves out background kills, exits Sentry reports, and exits on purpose', () => {
    expect(
      getUnreportedVisibleExits(
        report([
          exit({ reason: 'LOW_MEMORY', importance: 400 }),
          exit({ reason: 'CRASH' }),
          exit({ reason: 'CRASH_NATIVE' }),
          exit({ reason: 'ANR' }),
          exit({ reason: 'USER_REQUESTED' }),
          exit({ reason: 'PACKAGE_UPDATED' }),
          exit({ reason: 'EXIT_SELF' }),
        ])
      )
    ).toEqual([])
  })

  it('has nothing to report where Android keeps no exit info', () => {
    expect(getUnreportedVisibleExits({ supported: false })).toEqual([])
  })
})

describe('reportPreviousAndroidExits', () => {
  beforeEach(() => jest.clearAllMocks())

  it('sends one Sentry event per visible kill, coded by its reason', () => {
    mockTakeNewExitReasons.mockReturnValue(
      report([exit({ reason: 'LOW_MEMORY' }), exit({ reason: 'LOW_MEMORY', importance: 400 })])
    )
    reportPreviousAndroidExits(Date.parse('2026-12-27T08:30:00Z'))

    expect(mockCaptureException).toHaveBeenCalledTimes(1)
    expect(mockCaptureException.mock.calls[0][0].message).toBe('ANDROID_EXIT_LOW_MEMORY: lmk')
    expect(mockScope.setTag).toHaveBeenCalledWith(
      'diagnostic.error_code',
      'ANDROID_EXIT_LOW_MEMORY'
    )
    expect(mockScope.setTag).toHaveBeenCalledWith('android_exit.importance', 'foreground')
    expect(mockScope.setContext).toHaveBeenCalledWith(
      'android_exit',
      expect.objectContaining({ pssMb: 500, deviceTotalMemoryMb: 4096, minutesSinceExit: 30 })
    )
  })

  it('stays silent where the module is missing or throws', () => {
    mockTakeNewExitReasons.mockReturnValue({ supported: false })
    reportPreviousAndroidExits()
    mockTakeNewExitReasons.mockImplementation(() => {
      throw new Error('boom')
    })
    reportPreviousAndroidExits()
    expect(mockCaptureException).not.toHaveBeenCalled()
  })
})
