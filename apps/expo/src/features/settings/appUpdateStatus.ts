import { useAtomValue } from 'jotai/react'
import { atom } from 'jotai/vanilla'

/**
 * Where this launch's OTA update stands. The automatic check and the settings row share it: the
 * row of « Plus » is the only place that tells of it, and « … » carries a dot while it is ready.
 */
export type AppUpdateStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'upToDate' | 'error'

export const appUpdateStatusAtom = atom<AppUpdateStatus>('idle')

/** A downloaded update waits for a restart; the next launch runs it anyway. */
export const useIsAppUpdateReady = () => useAtomValue(appUpdateStatusAtom) === 'ready'
