/**
 * « Une foi, des traditions » (ADR-0130): the content of a language as its file holds it, and what
 * is counted from it. The application and the public site read the same files of the media host
 * and count the same way, so a figure is the same wherever it is read.
 */

/** A population of Christians counted together (catholics, orthodox, protestants…), by its letter. */
export type PopulationKey = 'C' | 'O' | 'P' | 'I' | 'A' | 'J' | 'M'

/**
 * The share of each population whose Church teaches a position officially (1 = all of it), or an
 * absolute number of millions (`n`) for a position held across populations.
 */
export type Weights = Partial<Record<PopulationKey, number>> | { n: number }

export type Population = { millions: number; label: string; source: string }

export type Tradition = {
  id: string
  name: string
  /** When and where it began: a single year (or century) and the event behind it. */
  origin: { year: string; event: string }
  /** The text the tradition takes as its reference. */
  reference: string
  populations: PopulationKey[]
  description: string
  monogram: string
  /** Members as written (« 23,7 M », « ≈ 78 M »), with the body or study that counts them. */
  members: { value: string; source: string }
  /** « Connaître cette tradition »: a longer text to read, once written. */
  about?: TraditionAbout
}

/** The same sections for every tradition, so that none is told at greater length than another. */
export type TraditionAbout = {
  portrait: string[]
  center: string[]
  milestones: { date: string; text: string }[]
  life: string[]
  today: string[]
  texts: { title: string; note: string; url: string }[]
  sources: string
}

export type Position = {
  label: string
  /** The traditions whose official texts hold this position; empty for a school of thought. */
  traditions: string[]
  weights: Weights | null
  /** The official text cited. */
  source?: string
  /** The share is a floor: other Churches outside the eleven hold it too. */
  atLeast?: boolean
  /** The position explained to the reader, in the debate page only. */
  explanation?: string
}

export type Doctrine = {
  id: string
  /** Index in `groups`. */
  group: number
  title: string
  question: string
  /** What every tradition holds on this question. */
  common?: string
  /** Words a reader may search for: other names, people, verses, dates. */
  keywords?: string[]
  positions: Position[]
}

export type DebateVoices = {
  title: string
  toc: string
  intro: string
  rows: { key: string; label: string }[]
  items: { tradition: string; cells: Record<string, string>; source?: string }[]
}

/** « Comprendre le débat »: every position explained, the passages and their readings, the history. */
export type Debate = {
  title: string
  question: string
  intro: string
  common: string
  positions: Position[]
  /** The names of the two readings compared on each passage. */
  readings: [string, string]
  passages: { reference: string; readings: [string, string] }[]
  heart: string[]
  history: { date: string; text: string }[]
  /** Other verses the traditions cite, beyond the passages above. */
  otherVerses: string
  voices?: DebateVoices
}

export type ConfessionsContent = {
  version: number
  language: string
  /** All Christians, in millions. */
  total: number
  populations: Record<PopulationKey, Population>
  groups: string[]
  traditions: Tradition[]
  doctrines: Doctrine[]
  debates: Record<string, Debate>
}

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

const HASH_PATTERN = /^[0-9a-f]{12}$/

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** The current file of a language, from the text of the catalog. */
export const readCatalogHash = (text: string, language: string): string | undefined => {
  const catalog = parseJson(text)
  if (
    !isRecord(catalog) ||
    catalog.format !== 'bible-strong-confessions-catalog' ||
    catalog.version !== 1 ||
    !isRecord(catalog.languages)
  )
    return undefined
  const entry = catalog.languages[language]
  return isRecord(entry) && typeof entry.hash === 'string' && HASH_PATTERN.test(entry.hash)
    ? entry.hash
    : undefined
}

/** Reads a content file, or nothing when it is not one this version of the app knows. */
export const parseConfessions = (text: string): ConfessionsContent | undefined => {
  const content = parseJson(text)
  return isRecord(content) &&
    content.version === 1 &&
    Array.isArray(content.groups) &&
    Array.isArray(content.traditions) &&
    Array.isArray(content.doctrines) &&
    isRecord(content.debates)
    ? (content as unknown as ConfessionsContent)
    : undefined
}
