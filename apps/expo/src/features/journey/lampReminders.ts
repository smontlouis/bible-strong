/**
 * The lamp's notifications (ADR-0129), scheduled with the reading reminders: in the evening while
 * the lamp waits for the day, on the last evening to catch up a missed day, and in the morning when
 * a reserve covered one. Planned as if the reader did nothing more; anything done computes them
 * again, and the reconciliation withdraws the ones no longer true.
 */
import type { TFunction } from 'i18next'

import type { ReadingReminder } from '~features/daily-reading/readingReminderSchedule'

import type { ActivityDay } from './activity'
import { lampAlertText } from './lampFormat'
import { planLampAlerts, type LampAlert } from './lampNews'

/** The lamp waits until the evening, well before the day turns at 3 a.m. */
export const LAMP_EVENING = { hour: 20, minute: 0 }
/** A reserve is used at the turn of the day; the reader hears of it in the morning. */
export const LAMP_MORNING = { hour: 9, minute: 0 }
/** A daily reminder this late in the evening already reminds of the day: no second notification. */
const LATE_DAILY_HOUR = 19

const at = (date: string, time: { hour: number; minute: number }) => {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day, time.hour, time.minute).getTime()
}

export type LampReminder = ReadingReminder & { title: string; body: string }

export const buildLampReminders = ({
  days,
  today,
  owner,
  language,
  t,
  daily = [],
  now = new Date(),
}: {
  days: Record<string, ActivityDay>
  /** The reader's day of the journal. */
  today: string
  owner: string
  language: string
  t: TFunction
  /** The daily reminders already planned, to leave an evening to a late one. */
  daily?: ReadingReminder[]
  now?: Date
}): LampReminder[] =>
  planLampAlerts(days, today).flatMap((alert: LampAlert) => {
    const timestamp = at(alert.date, alert.kind === 'evening' ? LAMP_EVENING : LAMP_MORNING)
    if (timestamp <= now.getTime()) return []
    // A last chance is always said; a plain evening is left to a late daily reminder.
    if (alert.kind === 'evening' && !(alert.expiring.length && !alert.covered)) {
      const late = daily.find(
        reminder =>
          reminder.id === `reading:daily:${alert.date}` &&
          new Date(reminder.timestamp).getHours() >= LATE_DAILY_HOUR
      )
      if (late) return []
    }
    const scope = alert.kind === 'evening' ? 'lamp' : 'lamp-reserve'
    return [
      {
        id: `reading:${scope}:${alert.date}`,
        timestamp,
        ...lampAlertText(alert, language, t),
        data: {
          kind: 'journey',
          date: alert.date,
          owner,
          scope,
          deliveryAt: String(timestamp),
        },
      },
    ]
  })
