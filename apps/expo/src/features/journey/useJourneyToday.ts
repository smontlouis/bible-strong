import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

import { DAY_START_HOUR } from '~features/reading-journal/journalModel'

import { journeyDate } from './streak'

/** Milliseconds until the reader's day turns, at 3 a.m. local time. */
const untilNextDay = (now: Date) => {
  const next = new Date(now.getTime())
  next.setHours(DAY_START_HOUR, 0, 0, 0)
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1)
  return next.getTime() - now.getTime()
}

/**
 * The reader's calendar date, kept current: it turns at 3 a.m. while the app stays open, and is
 * read again when the app comes back to the foreground, so an app left open overnight never shows
 * yesterday's lamp.
 */
export const useJourneyToday = () => {
  const [today, setToday] = useState(journeyDate)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      setToday(journeyDate())
      if (timer) clearTimeout(timer)
      // One more second past the turn, so the date read is already the new one.
      timer = setTimeout(refresh, untilNextDay(new Date()) + 1000)
    }
    refresh()
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh()
    })
    return () => {
      if (timer) clearTimeout(timer)
      subscription.remove()
    }
  }, [])

  return today
}
