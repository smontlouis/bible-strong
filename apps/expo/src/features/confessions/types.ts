/** The content of the Confessions section, as `content/confessions.<lang>.json` holds it. */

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
