import type { Doctrine } from '@bible-strong/resource-domain/confessions'

export {
  formatShare,
  positionOf,
  positionShare,
  proximity,
  rankPositions,
  traditionProfile,
  type RankedPosition,
  type TraditionPosition,
} from '@bible-strong/resource-domain/confessions'

/** Whether a doctrine or a tradition matches what the reader typed, accents and case aside. */
export const matchesQuery = (text: string, query: string) => {
  const fold = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const q = fold(query.trim())
  return !q || fold(text).includes(q)
}

/** Whether a doctrine answers a search: its title, question, keywords or one of its positions. */
export const doctrineMatches = (doctrine: Doctrine, query: string) =>
  matchesQuery(
    [
      doctrine.title,
      doctrine.question,
      ...(doctrine.keywords ?? []),
      ...doctrine.positions.map(position => position.label),
    ].join(' · '),
    query
  )
