/** The words of the lamp (ADR-0129): its announcements at the top of the screen, its notifications. */
import type { TFunction } from 'i18next'

import type { LampAlert, LampNews } from './lampNews'

/** The weekday of a calendar date of the journal: « mardi ». The lamp's days are never far off. */
export const weekdayName = (date: string, language: string) => {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(language, { weekday: 'long' })
}

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

/** What is left to catch up, in one line: « Encore un chapitre… pour rattraper mardi. » */
const owedLine = (owed: string[], language: string, t: TFunction) =>
  t('journey.lamp.owed', { count: owed.length, day: weekdayName(owed[0], language) })

/** The words of the lamp at the top of the screen, and the drawing beside them. */
export const lampNewsView = (
  news: LampNews,
  language: string,
  t: TFunction
): { title: string; detail: string; icon: 'lamp' | 'vial' } => {
  switch (news.kind) {
    case 'lit':
      return {
        title: t('journey.celebration.lit'),
        detail: t('journey.celebration.days', { count: news.days }),
        icon: 'lamp',
      }
    case 'litOwing':
      return {
        title: t('journey.lamp.litOwing'),
        detail: owedLine(news.owed, language, t),
        icon: 'lamp',
      }
    case 'caught':
      return {
        title:
          news.dates.length === 1
            ? capitalize(t('journey.lamp.caughtDay', { day: weekdayName(news.dates[0], language) }))
            : t('journey.lamp.caughtDays', { count: news.dates.length }),
        detail: news.owed.length
          ? owedLine(news.owed, language, t)
          : t('journey.lamp.holds', { count: news.days }),
        icon: 'lamp',
      }
    case 'reserveEarned':
      return {
        title: t('journey.celebration.reserve'),
        detail: t('journey.celebration.reserveDetail'),
        icon: 'vial',
      }
    case 'reserveUsed':
      return {
        title:
          news.dates.length === 1
            ? t('journey.lamp.reserveUsed', { day: weekdayName(news.dates[0], language) })
            : t('journey.lamp.reserveUsedDays', { count: news.dates.length }),
        detail: t('journey.lamp.stillBurns', { count: news.days }),
        icon: 'vial',
      }
  }
}

/** The title and the text of a notification of the lamp. */
export const lampAlertText = (alert: LampAlert, language: string, t: TFunction) => {
  if (alert.kind === 'reserveUsed')
    return {
      title:
        alert.dates.length === 1
          ? t('journey.lamp.reserveUsed', { day: weekdayName(alert.dates[0], language) })
          : t('journey.lamp.reserveUsedDays', { count: alert.dates.length }),
      body: t('journey.lamp.stillBurns', { count: alert.days }),
    }
  if (alert.expiring.length && !alert.covered)
    return {
      title: t('journey.lamp.alert.lastChanceTitle', {
        day: weekdayName(alert.expiring[0], language),
      }),
      body: t('journey.lamp.alert.lastChance', { count: alert.needed }),
    }
  if (alert.covered)
    return {
      title: t('journey.lamp.alert.waitingTitle'),
      body: t('journey.lamp.alert.waitingReserve', {
        day: weekdayName(alert.expiring[0], language),
      }),
    }
  if (alert.owed.length)
    return {
      title: t('journey.lamp.alert.waitingTitle'),
      body: t('journey.lamp.alert.waitingOwed', {
        count: alert.owed.length,
        total: alert.owed.length + 1,
        day: weekdayName(alert.owed[0], language),
      }),
    }
  return {
    title: t('journey.lamp.alert.waitingTitle'),
    body: t('journey.lamp.alert.waiting', { count: alert.days }),
  }
}
