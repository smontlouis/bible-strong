import type { TFunction } from 'i18next'

import type { ActivityDay } from '../activity'
import { buildLampReminders } from '../lampReminders'
import { addDays } from '../streak'

const TODAY = '2026-12-12'
const t = ((key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key) as unknown as TFunction

const days: Record<string, ActivityDay> = {
  [addDays(TODAY, -2)]: { kinds: ['read'], chapters: 1 },
  [addDays(TODAY, -1)]: { kinds: ['read'], chapters: 1 },
}

const build = (now: Date, daily = []) =>
  buildLampReminders({ days, today: TODAY, owner: 'reader', language: 'fr', t, daily, now })

describe('buildLampReminders', () => {
  it('plans the lamp’s evenings at 8 p.m., opening the series', () => {
    const reminders = build(new Date(2026, 11, 12, 10))
    expect(reminders.map(reminder => reminder.id)).toEqual([
      `reading:lamp:${TODAY}`,
      `reading:lamp:${addDays(TODAY, 1)}`,
      `reading:lamp:${addDays(TODAY, 2)}`,
    ])
    expect(new Date(reminders[0].timestamp)).toEqual(new Date(2026, 11, 12, 20, 0))
    expect(reminders[0].data).toMatchObject({ kind: 'journey', date: TODAY, owner: 'reader' })
    expect(reminders[0].title).toBe('journey.lamp.alert.waitingTitle')
    expect(reminders[0].body).toContain('journey.lamp.alert.waiting {"count":2}')
    // The last evening of today's window says the lamp would go out.
    expect(reminders[2].title).toContain('journey.lamp.alert.lastChanceTitle')
  })

  it('leaves out an evening already past', () => {
    const reminders = build(new Date(2026, 11, 12, 21))
    expect(reminders[0].id).toBe(`reading:lamp:${addDays(TODAY, 1)}`)
  })

  it('leaves a plain evening to a late daily reminder', () => {
    const late = {
      id: `reading:daily:${TODAY}`,
      timestamp: new Date(2026, 11, 12, 21, 30).getTime(),
      data: {},
    }
    const reminders = build(new Date(2026, 11, 12, 10), [late] as never)
    expect(reminders.map(reminder => reminder.id)).not.toContain(`reading:lamp:${TODAY}`)
  })
})
