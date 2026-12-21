import { ask, message } from '@tauri-apps/plugin-dialog'
import { relaunch } from '@tauri-apps/plugin-process'
import { check, type Update } from '@tauri-apps/plugin-updater'

import { appLogger } from '~helpers/agentObservability'
import { toast } from '~helpers/toast'
import i18n from '~i18n'

import { desktopBootstrap, invoke } from './bridge'

/** A check or an install is under way: a second one waits for the next call. */
let busy = false

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** One line in the updater's log on disk (`updates.log` in the app's log folder). */
const log = (line: string) => {
  invoke('update_log', { line }).catch(() => {})
}

const installAndRelaunch = async (update: Update) => {
  const id = toast.info(i18n.t('desktop.update.installing'), { duration: Infinity })
  log(`install ${update.version}: download`)
  try {
    await update.downloadAndInstall()
    log(`install ${update.version}: installed, relaunching`)
    await relaunch()
  } catch (error) {
    toast.dismiss(id)
    log(`install ${update.version}: failed: ${errorText(error)}`)
    appLogger.captureError('startup', 'desktop.update.install_failed', error)
    await message(i18n.t('desktop.update.installFailed', { error: errorText(error) }), {
      title: 'Bible Strong',
      kind: 'error',
    })
  }
}

/**
 * Looks for a signed update (`tauri-plugin-updater`). The Mac App Store build has no updater:
 * the store updates it. `announce` reports an up-to-date app too, for the menu command.
 *
 * A found update is offered in a native dialog, not a toast: a toast's button was never clicked
 * in the macOS web view (its swipe gesture took the click), so no desktop app updated itself.
 */
export const checkDesktopUpdate = async ({ announce }: { announce: boolean }) => {
  if (!desktopBootstrap().updater || busy) return
  busy = true
  try {
    let update: Update | null
    try {
      update = await check()
    } catch (error) {
      log(`check: failed: ${errorText(error)}`)
      appLogger.warn('startup', 'desktop.update.check_failed', { error })
      if (announce) toast.error(i18n.t('desktop.update.failed'))
      return
    }
    if (!update) {
      if (announce) toast.success(i18n.t('desktop.update.upToDate'))
      return
    }
    log(`check: ${update.version} available`)
    const restart = await ask(i18n.t('desktop.update.available', { version: update.version }), {
      title: 'Bible Strong',
      kind: 'info',
      okLabel: i18n.t('desktop.update.restart'),
      cancelLabel: i18n.t('desktop.update.later'),
    })
    if (!restart) {
      log(`check: ${update.version} put off`)
      return
    }
    await installAndRelaunch(update)
  } finally {
    busy = false
  }
}
