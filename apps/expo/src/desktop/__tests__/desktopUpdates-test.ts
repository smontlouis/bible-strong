import { ask, message } from '@tauri-apps/plugin-dialog'
import { relaunch } from '@tauri-apps/plugin-process'
import { check } from '@tauri-apps/plugin-updater'

import { invoke } from '../bridge'
import { checkDesktopUpdate } from '../desktopUpdates'

jest.mock('@tauri-apps/plugin-dialog', () => ({ ask: jest.fn(), message: jest.fn() }))
jest.mock('@tauri-apps/plugin-process', () => ({ relaunch: jest.fn() }))
jest.mock('@tauri-apps/plugin-updater', () => ({ check: jest.fn() }))
jest.mock('~helpers/toast', () => ({
  toast: Object.assign(jest.fn(), {
    info: jest.fn(() => 'toast'),
    success: jest.fn(),
    error: jest.fn(),
    dismiss: jest.fn(),
  }),
}))
jest.mock('~helpers/agentObservability', () => ({
  appLogger: { captureError: jest.fn(), warn: jest.fn() },
}))
jest.mock('~i18n', () => ({
  t: (key: string, values?: Record<string, string>) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
}))
jest.mock('../bridge', () => ({
  desktopBootstrap: () => ({ updater: true }),
  invoke: jest.fn(() => Promise.resolve()),
}))

const update = (downloadAndInstall = jest.fn(() => Promise.resolve())) => ({
  version: '28.5.3',
  downloadAndInstall,
})

const logged = () => (invoke as jest.Mock).mock.calls.map(([, args]) => args.line)

beforeEach(() => jest.clearAllMocks())

describe('checkDesktopUpdate', () => {
  it('offers a found update in a native dialog, then installs it and relaunches', async () => {
    const found = update()
    ;(check as jest.Mock).mockResolvedValue(found)
    ;(ask as jest.Mock).mockResolvedValue(true)

    await checkDesktopUpdate({ announce: false })

    expect(ask).toHaveBeenCalledWith(
      'desktop.update.available {"version":"28.5.3"}',
      expect.objectContaining({
        okLabel: 'desktop.update.restart',
        cancelLabel: 'desktop.update.later',
      })
    )
    expect(found.downloadAndInstall).toHaveBeenCalled()
    expect(relaunch).toHaveBeenCalled()
    expect(logged()).toEqual([
      'check: 28.5.3 available',
      'install 28.5.3: download',
      'install 28.5.3: installed, relaunching',
    ])
  })

  it('installs nothing when the reader puts it off', async () => {
    const found = update()
    ;(check as jest.Mock).mockResolvedValue(found)
    ;(ask as jest.Mock).mockResolvedValue(false)

    await checkDesktopUpdate({ announce: true })

    expect(found.downloadAndInstall).not.toHaveBeenCalled()
    expect(relaunch).not.toHaveBeenCalled()
  })

  it('shows and logs the real error when the install fails', async () => {
    ;(check as jest.Mock).mockResolvedValue(
      update(jest.fn(() => Promise.reject(new Error('Invalid encoding in minisign data'))))
    )
    ;(ask as jest.Mock).mockResolvedValue(true)

    await checkDesktopUpdate({ announce: false })

    expect(relaunch).not.toHaveBeenCalled()
    expect(message).toHaveBeenCalledWith(
      'desktop.update.installFailed {"error":"Invalid encoding in minisign data"}',
      expect.objectContaining({ kind: 'error' })
    )
    expect(logged()).toContain('install 28.5.3: failed: Invalid encoding in minisign data')
  })

  it('asks nothing when the app is up to date', async () => {
    ;(check as jest.Mock).mockResolvedValue(null)

    await checkDesktopUpdate({ announce: false })

    expect(ask).not.toHaveBeenCalled()
  })
})
