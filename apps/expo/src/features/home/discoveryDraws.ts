import type {
  StrongLexiconEntityCategory,
  StrongLexiconListedEntity,
} from '@bible-strong/resource-domain/strong-lexicon'

import type { TimelineEvent, TimelineSection } from '~features/timeline/types'

/**
 * The draws of the home's « Au hasard » cards beyond the lexicons: a character, a place, an event
 * of the timeline and a BibleProject video. Pure, so they are tested without the resources.
 */

/** Below this many painted entries, the well-known unpainted ones join the draw. */
export const MIN_PAINTED_POOL = 24
/** An entity named in fewer chapters is too obscure to be drawn unpainted. */
export const MIN_ENTITY_CHAPTERS = 5

type Random = () => number

/** One item of the pool at random, another than `previous` whenever the pool allows it. */
export const pickRandom = <T>(
  pool: readonly T[],
  previous?: T,
  random: Random = Math.random
): T | undefined => {
  const candidates =
    previous !== undefined && pool.length > 1 ? pool.filter(item => item !== previous) : pool
  if (!candidates.length) return undefined
  return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))]
}

/**
 * The entities a card draws from: those of the family with a portrait or a painting, joined by the
 * well-known ones when few are painted yet (or the catalog has not been read).
 */
export const getEntityDrawPool = (
  entities: readonly StrongLexiconListedEntity[],
  category: Extract<StrongLexiconEntityCategory, 'person' | 'place'>,
  painted: (uniqueName: string) => boolean
): StrongLexiconListedEntity[] => {
  const family = entities.filter(entity => entity.category === category && entity.name)
  const withPicture = family.filter(entity => painted(entity.uniqueName))
  if (withPicture.length >= MIN_PAINTED_POOL) return withPicture
  return family.filter(
    entity => painted(entity.uniqueName) || entity.chapterCount >= MIN_ENTITY_CHAPTERS
  )
}

export const drawEntity = (
  entities: readonly StrongLexiconListedEntity[],
  category: Extract<StrongLexiconEntityCategory, 'person' | 'place'>,
  painted: (uniqueName: string) => boolean,
  previous?: string,
  random?: Random
): StrongLexiconListedEntity | undefined => {
  const pool = getEntityDrawPool(entities, category, painted)
  const name = pickRandom(
    pool.map(entity => entity.uniqueName),
    previous,
    random
  )
  return pool.find(entity => entity.uniqueName === name)
}

/**
 * The events a card draws from: the painted ones when there are enough, otherwise every event
 * that has a picture of its own.
 */
export const getTimelineDrawPool = (
  sections: readonly TimelineSection[],
  painted: (slug: string) => boolean
): TimelineEvent[] => {
  const events = sections.flatMap(section => section.events).filter(event => event.slug)
  const withPainting = events.filter(event => painted(event.slug))
  if (withPainting.length >= MIN_PAINTED_POOL) return withPainting
  return events.filter(event => painted(event.slug) || event.image)
}

export const drawTimelineEvent = (
  sections: readonly TimelineSection[],
  painted: (slug: string) => boolean,
  previous?: string,
  random?: Random
): TimelineEvent | undefined => {
  const pool = getTimelineDrawPool(sections, painted)
  const slug = pickRandom(
    pool.map(event => event.slug),
    previous,
    random
  )
  return pool.find(event => event.slug === slug)
}
