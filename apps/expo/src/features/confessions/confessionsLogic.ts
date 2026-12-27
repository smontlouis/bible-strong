import type { ConfessionsContent, Doctrine, Position, Weights } from './types'

/** The share of all Christians whose Church officially holds a position, in percent. */
export const positionShare = (
  content: Pick<ConfessionsContent, 'total' | 'populations'>,
  weights: Weights | null | undefined
): number | null => {
  if (!weights) return null
  if ('n' in weights && typeof weights.n === 'number') return (weights.n / content.total) * 100
  let millions = 0
  for (const [key, weight] of Object.entries(weights)) {
    const population = content.populations[key as keyof typeof content.populations]
    if (population && typeof weight === 'number') millions += population.millions * weight
  }
  return (millions / content.total) * 100
}

/** Languages that print « 12 % » with a space; the others glue the sign (« 12% »). */
const SPACED_PERCENT = ['fr', 'de', 'es']

/** A share as the page prints it: « 0,9 % » under one, « 12 % » above, « — » when unknown. */
export const formatShare = (share: number | null, language: string, atLeast = false): string => {
  if (share == null) return '—'
  const code = language.slice(0, 2)
  const decimalComma = code !== 'en'
  const number =
    share < 1 ? share.toFixed(1).replace('.', decimalComma ? ',' : '.') : String(Math.round(share))
  return `${atLeast ? '≥ ' : ''}${number}${SPACED_PERCENT.includes(code) ? ' %' : '%'}`
}

export type RankedPosition = { position: Position; index: number; share: number | null }

/** The positions of a doctrine, the most widely held first; unknown shares last. */
export const rankPositions = (
  content: Pick<ConfessionsContent, 'total' | 'populations'>,
  positions: Position[]
): RankedPosition[] =>
  positions
    .map((position, index) => ({
      position,
      index,
      share: positionShare(content, position.weights),
    }))
    .sort((a, b) => (b.share ?? -1) - (a.share ?? -1))

/** The index of the position a tradition holds on a doctrine, or -1. */
export const positionOf = (doctrine: Doctrine, tradition: string) =>
  doctrine.positions.findIndex(position => position.traditions.includes(tradition))

/** On how many doctrines two traditions hold the same position, of those both answer. */
export const proximity = (doctrines: Doctrine[], a: string, b: string) => {
  let compared = 0
  let same = 0
  for (const doctrine of doctrines) {
    const x = positionOf(doctrine, a)
    const y = positionOf(doctrine, b)
    if (x < 0 || y < 0) continue
    compared++
    if (x === y) same++
  }
  return { compared, same, ratio: compared ? (same / compared) * 100 : 0 }
}

export type TraditionPosition = { doctrine: Doctrine; position: Position; share: number | null }

/**
 * A tradition's positions, split as its page shows them: where it holds the most widely held
 * position, and where its position gathers fewer than one Christian in ten.
 */
export const traditionProfile = (content: ConfessionsContent, tradition: string) => {
  const all: TraditionPosition[] = []
  for (const doctrine of content.doctrines) {
    const index = positionOf(doctrine, tradition)
    if (index < 0) continue
    const position = doctrine.positions[index]
    all.push({ doctrine, position, share: positionShare(content, position.weights) })
  }
  // Counted in traditions, not in believers, so that every tradition is read the same way.
  const shared = all
    .filter(({ position }) => position.traditions.length > 1)
    .sort((a, b) => b.position.traditions.length - a.position.traditions.length)
  const own = all.filter(({ position }) => position.traditions.length === 1)
  return { all, shared, own }
}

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
