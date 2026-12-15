import { useEffect } from 'react'
import { useDispatch, useStore } from 'react-redux'
import { appLogger } from '~helpers/agentObservability'
import { collection, doc, firebaseDb, getDocs, onSnapshot, setDoc } from '~helpers/firebase'
import useLogin from '~helpers/useLogin'
import { receiveActivityYear } from '~redux/modules/activity'
import type { RootState } from '~redux/modules/reducer'
import {
  emptyActivityYear,
  getJournalDate,
  getJournalYear,
  getMissingActivity,
  isClearedSince,
  parseActivityYear,
} from './journalModel'

/**
 * Follows the account's journal of the current year (ADR-0128): one document, one listener. Its
 * snapshots are merged into the device's journal; on the first one, what the device holds and the
 * account lacks (a guest's reading, a write lost) is written back, flags only, so nothing is lost
 * and nothing written twice changes anything.
 */
export const useActivityJournalSync = ({ enabled }: { enabled: boolean }) => {
  const { isLogged, isSessionLost, user } = useLogin()
  const dispatch = useDispatch()
  const store = useStore<RootState>()
  const userId = enabled && isLogged && !isSessionLost ? user.id : undefined
  const year = getJournalYear(getJournalDate(new Date()))

  useEffect(() => {
    if (!userId) return
    const path = `users/${userId}/activity/${year}`
    let isFirstSnapshot = true
    const unsubscribe = onSnapshot(
      doc(firebaseDb, path),
      snapshot => {
        const remote = parseActivityYear(snapshot.data())
        if (isFirstSnapshot) {
          isFirstSnapshot = false
          const local = store.getState().activity.journal[year] ?? emptyActivityYear()
          // Emptied on another device since: nothing of this device's journal goes back.
          const missing = isClearedSince(local, remote)
            ? undefined
            : getMissingActivity(local, remote)
          if (missing) {
            setDoc(doc(firebaseDb, path), missing, { merge: true }).catch(error =>
              appLogger.captureError('sync', 'activity.backfill_failed', error)
            )
          }
        }
        dispatch(receiveActivityYear({ year, data: remote }))
      },
      error => appLogger.warn('sync', 'activity.listener_failed', { message: String(error) })
    )
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, year])

  // The past years change rarely: read once per account, for « Mon parcours » on a new device.
  useEffect(() => {
    if (!userId) return
    let active = true
    getDocs(collection(firebaseDb, `users/${userId}/activity`))
      .then(snapshot => {
        if (!active) return
        snapshot.docs.forEach(document => {
          if (document.id === year) return
          dispatch(
            receiveActivityYear({ year: document.id, data: parseActivityYear(document.data()) })
          )
        })
      })
      .catch(error =>
        appLogger.warn('sync', 'activity.past_years_failed', { message: String(error) })
      )
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])
}
