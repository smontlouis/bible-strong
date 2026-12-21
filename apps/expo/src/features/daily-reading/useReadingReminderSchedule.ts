import { useQueryClient } from '@tanstack/react-query'
import { useAtom, useAtomValue } from 'jotai/react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector, useStore } from 'react-redux'
import { lampForReminder } from '~features/journey/journey'
import { deriveDays } from '~features/journey/activity'
import { useJourneyOpen } from '~features/journey/journeyOpening'
import { lampAlertsAtom } from '~features/journey/lampAlertsAtom'
import { buildLampReminders } from '~features/journey/lampReminders'
import { useJourneyToday } from '~features/journey/useJourneyToday'
import { getCurrentAuthUser } from '~helpers/firebaseAuthRuntime'
import { addPlan, fetchPlan } from '~redux/modules/plan'
import type { RootState } from '~redux/modules/reducer'
import type { AppDispatch } from '~redux/store'
import type { createReadingReminderQueue, ReminderDelivery } from './readingReminderReconciler'
import { buildReadingReminderSchedule } from './readingReminderSchedule'
import { readingReminderStateAtom } from './readingReminderState'
import { useLocalReadingDate } from './useDailyMeditation'

/**
 * Keeps the reminders the system holds in step with the reader's daily reading and plans: loads
 * the readings they need, then reconciles the next weeks through the platform's queue (Notifee on
 * iOS and Android, the shell on the desktop app). `activation` counts the app's returns to the
 * front, which may bring a new day or a new time zone.
 */
export const useReadingReminderSchedule = (
  readingReminderQueue: ReturnType<typeof createReadingReminderQueue>,
  activation: number
) => {
  const sourceId = useSelector((state: RootState) => state.user.bible.settings.dailyMeditationId)
  const time = useSelector((state: RootState) => state.user.notifications.verseOfTheDay)
  const plans = useSelector((state: RootState) => state.plan.myPlans)
  const ongoing = useSelector((state: RootState) => state.plan.ongoingPlans)
  const userId = useSelector((state: RootState) => state.user.id)
  const [runtime, setRuntime] = useAtom(readingReminderStateAtom)
  const today = useLocalReadingDate()
  const timezoneOffset = new Date().getTimezoneOffset()
  const store = useStore<RootState>()
  const dispatch = useDispatch<AppDispatch>()
  const queryClient = useQueryClient()
  const { t, i18n } = useTranslation()
  // « Mon parcours » (ADR-0128): the daily reminder speaks of the lamp, and is withdrawn for a day
  // already held by a reading, a chapter heard, the meditation or a plan's day.
  const journeyOpen = useJourneyOpen()
  const journal = useSelector((state: RootState) => state.activity.journal)
  const lampDay = useJourneyToday()
  const lamp = journeyOpen ? lampForReminder(Object.values(journal), lampDay) : undefined
  // The lamp's own notifications: the evenings it waits, a last chance, a reserve used.
  const lampAlertsOn = useAtomValue(lampAlertsAtom)
  const lampDays = journeyOpen && lampAlertsOn ? deriveDays(Object.values(journal)) : undefined
  // The journal moves the lamp's notifications; none while they are off.
  const lampJournal = lampDays ? journal : undefined

  useEffect(() => {
    const owner = getCurrentAuthUser()?.uid ?? ''
    if (owner !== userId) return
    let active = true
    const needed = new Set([
      ...(sourceId && time ? [sourceId] : []),
      ...ongoing.filter(plan => plan.startDate && plan.reminderTime).map(plan => plan.id),
    ])
    for (const id of needed) {
      if (plans.some(plan => plan.id === id)) continue
      void queryClient
        .fetchQuery({
          queryKey: ['reading-content', id],
          queryFn: () => dispatch(fetchPlan({ id, enroll: false })).unwrap(),
          staleTime: Infinity,
          retry: 1,
        })
        .then(plan => {
          if (
            active &&
            owner === (getCurrentAuthUser()?.uid ?? '') &&
            owner === store.getState().user.id
          )
            dispatch(addPlan(plan))
        })
        .catch(() => {
          if (active) setRuntime(current => ({ ...current, phase: 'error' }))
        })
    }
    return () => {
      active = false
    }
  }, [
    sourceId,
    time,
    ongoing,
    plans,
    userId,
    activation,
    runtime.retry,
    queryClient,
    dispatch,
    store,
    setRuntime,
  ])

  useEffect(() => {
    let active = true
    const owner = getCurrentAuthUser()?.uid ?? ''
    const desired = (
      owner === userId
        ? buildReadingReminderSchedule({ sourceId, time, plans, ongoing, owner })
        : []
    ).filter(reminder => !(lamp?.held && reminder.id === `reading:daily:${lampDay}`))
    const lampReminders =
      lampDays && owner === userId
        ? buildLampReminders({
            days: lampDays,
            today: lampDay,
            owner,
            language: i18n.language,
            t,
            daily: desired,
          })
        : []
    setRuntime(current => ({ ...current, phase: 'busy' }))
    void readingReminderQueue
      .reconcile(
        [
          ...desired.map(
            (reminder): ReminderDelivery => ({
              ...reminder,
              title: reminder.title ?? t('dailyReading.title'),
              body:
                reminder.id !== `reading:daily:${lampDay}` || !lamp
                  ? t('dailyReading.reminderBody')
                  : lamp.catchUp
                    ? t('journey.reminder.catchUp', { count: lamp.catchUp })
                    : lamp.waiting
                      ? t('journey.reminder.lampWaiting')
                      : t('dailyReading.reminderBody'),
            })
          ),
          ...lampReminders,
        ].sort((a, b) => a.timestamp - b.timestamp),
        owner
      )
      .then(result => {
        if (!active || result.phase === 'superseded') return
        const phase = result.phase
        setRuntime(current => ({
          ...current,
          phase,
          permission: result.permission ?? current.permission,
          through: result.through,
        }))
      })
      .catch(() => {
        if (active) setRuntime(current => ({ ...current, phase: 'error', through: {} }))
      })
    return () => {
      active = false
      readingReminderQueue.invalidate()
    }
    // The queue is one per platform, for the life of the app.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sourceId,
    time,
    plans,
    ongoing,
    today,
    timezoneOffset,
    userId,
    activation,
    runtime.retry,
    t,
    setRuntime,
    lamp?.held,
    lamp?.waiting,
    lamp?.catchUp,
    lampDay,
    lampJournal,
  ])
}
