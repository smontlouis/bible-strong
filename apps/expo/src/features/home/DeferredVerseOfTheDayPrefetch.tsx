import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useSelector } from 'react-redux'
import { useResourceAccess } from '~features/resources/resourceAccess'
import type { RootState } from '~redux/modules/reducer'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { refreshDailyCatalog } from '~features/daily-reading/readings/useDailyReadings'
import {
  findMeditationForDate,
  normalizeMeditationCollection,
  toCivilDate,
} from '~features/plans/readingCalendar'
import {
  getVerseOfTheDayPrefetchOffsets,
  VISIBLE_VERSE_OF_THE_DAY_OFFSETS,
} from './verseOfTheDayPolicy'
import { createVerseOfTheDayQueryOptions } from './verseOfTheDayQuery'

const scheduleIdleTask = (task: () => void) => {
  if (typeof globalThis.requestIdleCallback === 'function') {
    const handle = globalThis.requestIdleCallback(task, { timeout: 3_000 })
    return () => globalThis.cancelIdleCallback(handle)
  }

  const handle = setTimeout(task, 0)
  return () => clearTimeout(handle)
}

/**
 * What the home's « Aujourd'hui » needs, prepared when the app is idle after its start: the
 * verses of the day, the reader's meditation of each day, the scenes' catalog.
 */
const DeferredVerseOfTheDayPrefetch = () => {
  const queryClient = useQueryClient()
  const resources = useResourceAccess()
  const version = useDefaultBibleVersion()
  const notificationsEnabled = useSelector((state: RootState) =>
    Boolean(state.user.notifications.verseOfTheDay)
  )
  // The meditation the home's « Aujourd'hui » shows, when the reader chose one.
  const meditation = useSelector((state: RootState) => {
    const id = state.user.bible.settings.dailyMeditationId
    return id ? state.plan.myPlans.find(plan => plan.id === id) : undefined
  })

  // The idle callback and AppState subscription are external systems whose lifecycle must follow
  // this component: https://react.dev/learn/synchronizing-with-effects#step-3-add-cleanup-if-needed
  useEffect(() => {
    const prefetch = () => {
      for (const addDay of getVerseOfTheDayPrefetchOffsets(notificationsEnabled)) {
        void queryClient.prefetchQuery(createVerseOfTheDayQueryOptions(resources, version, addDay))
      }
      // The days of a meditation collection on this device: normalized and indexed now, so the
      // home's first opening finds each day's meditation at once; and the scenes' catalog.
      void refreshDailyCatalog()
      if (meditation?.sections.length) {
        const collection = normalizeMeditationCollection(meditation)
        const now = new Date()
        for (const addDay of VISIBLE_VERSE_OF_THE_DAY_OFFSETS)
          findMeditationForDate(
            collection,
            toCivilDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + addDay, 12))
          )
      }
    }

    let cancelScheduledTask = scheduleIdleTask(prefetch)
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        cancelScheduledTask()
        cancelScheduledTask = scheduleIdleTask(prefetch)
      }
    })

    return () => {
      cancelScheduledTask()
      subscription.remove()
    }
  }, [meditation, notificationsEnabled, queryClient, resources, version])

  return null
}

export default DeferredVerseOfTheDayPrefetch
