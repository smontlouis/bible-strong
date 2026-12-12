import type { TFunction } from 'i18next'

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
  options: { year?: boolean; weekday?: boolean; short?: boolean } = {}
) => {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(language, {
    day: 'numeric',
    month: options.year === false || options.short ? 'short' : 'long',
    ...(options.year !== false && { year: 'numeric' }),
    ...(options.weekday && { weekday: 'short' }),
  })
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
      return t('journey.steps.item.word', {
        word: item.word,
        strong: item.strong,
        reference: reference(item.book, item.chapter, item.verse),
      })
    case 'meditation':
      return t('journey.steps.item.meditation', {
        reference: reference(item.book, item.chapter, item.verse),
      })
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
