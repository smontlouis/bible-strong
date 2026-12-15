import formatDistance from 'date-fns/formatDistance'
import type { TFunction } from 'i18next'

import { getDateLocale } from '~helpers/languageUtils'

import verseToReference from '~helpers/verseToReference'

import { METAL_COLORS } from './badgeMetals'
import type { JourneyCelebration } from './journey'
import type { BadgeRank, StepItem } from './steps'

const ROMAN = ['I', 'II', 'III']

/** « Argent II », or « À débloquer » before the first level. */
export const rankName = (rank: BadgeRank | undefined, t: TFunction) => {
  if (!rank) return t('journey.badge.locked')
  return `${t(`journey.badge.${rank.metal}`)} ${ROMAN[rank.pip - 1] ?? rank.pip}`
}

/** A calendar date of the journal, written for the reader: « 12 mars 2021 ». */
export const formatJourneyDate = (
  date: string,
  language: string,
  options: { year?: boolean; weekday?: boolean } = {}
) => {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(language, {
    day: 'numeric',
    month: options.year === false ? 'short' : 'long',
    ...(options.year !== false && { year: 'numeric' }),
    ...(options.weekday && { weekday: 'short' }),
  })
}

/**
 * How long ago a calendar date of the journal was, as the highlights and notes say it:
 * « aujourd'hui », « hier », « il y a 3 jours », « il y a environ 1 an ».
 */
export const formatJourneyAgo = (
  date: string,
  language: string,
  t: TFunction,
  now: Date = new Date()
) => {
  const [year, month, day] = date.split('-').map(Number)
  const then = new Date(year, month - 1, day)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((today.getTime() - then.getTime()) / 86_400_000)
  if (days <= 0) return t('journey.ago.today')
  if (days === 1) return t('journey.ago.yesterday')
  return formatDistance(then, today, { locale: getDateLocale(language), addSuffix: true })
}

const reference = (book: number, chapter: number, verse?: number) =>
  verseToReference(verse ? `${book}-${chapter}-${verse}` : { bookNum: book, chapterNum: chapter })

/** What reached a tier, in a few words: « Note sur Jean 3:16 ». */
export const stepItemLabel = (item: StepItem, t: TFunction) => {
  switch (item.kind) {
    case 'chapter':
      return reference(item.book, item.chapter)
    case 'highlight':
      return t('journey.steps.item.highlight', {
        reference: reference(item.book, item.chapter, item.verse),
      })
    case 'note':
      return t('journey.steps.item.note', {
        reference: reference(item.book, item.chapter, item.verse),
      })
    case 'study':
      return `« ${item.title} »`
    case 'word':
      return item.book && item.chapter
        ? t('journey.steps.item.word', {
            word: item.word,
            strong: item.strong,
            reference: reference(item.book, item.chapter, item.verse),
          })
        : t('journey.steps.item.wordAlone', { word: item.word })
    case 'meditation':
      return item.book && item.chapter
        ? t('journey.steps.item.meditation', {
            reference: reference(item.book, item.chapter, item.verse),
          })
        : t('journey.steps.item.meditationOfDay')
    case 'kept':
      return t('journey.steps.item.kept')
    case 'streak':
      return t('journey.steps.item.streak')
    case 'card':
      return item.name
  }
}

/** The words of a celebration at the foot of a chapter. */
export const journeyCelebrationView = (celebration: JourneyCelebration, t: TFunction) => {
  switch (celebration.kind) {
    case 'lit':
      return {
        title: t('journey.celebration.lit'),
        detail: t('journey.celebration.days', { count: celebration.days }),
      }
    case 'caught':
      return {
        title: t('journey.celebration.caught'),
        detail: t('journey.celebration.days', { count: celebration.days }),
      }
    case 'reserve':
      return {
        title: t('journey.celebration.reserve'),
        detail: t('journey.celebration.reserveDetail'),
      }
    case 'step': {
      const { rank } = celebration
      const metal = t(`journey.badge.${rank.metal}`)
      const family = t('journey.steps.families.read.name')
      const { light, mid, dark } = METAL_COLORS[rank.metal]
      return {
        // A new metal is named; a level within the same metal is counted.
        title:
          rank.pip === 1
            ? t('journey.celebration.badgeMetal', { family, metal })
            : t('journey.celebration.badgeLevel', { family, level: rank.level }),
        detail: t('journey.steps.families.read.tier', { count: celebration.threshold }),
        medal: { light, mid, dark },
      }
    }
  }
}
