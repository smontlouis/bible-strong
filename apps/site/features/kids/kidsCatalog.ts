/**
 * The files of the children's stories on the media host (ADR-0133), as the workshop makes them
 * (`apps/resource-studio/workflows/kids-stories`), and the catalogue the pages read from them.
 */
export const KIDS_MEDIA_BASE_URL = 'https://media.bible-strong.app/kids'

const FORMAT = 'bible-strong-kids'
const VERSION = 1
/** The first series of the New Testament. */
const FIRST_OF_NEW_TESTAMENT = 'noel'

export type KidsDocument = { hash: string }
export type KidsPointer = {
  index: KidsDocument
  texts: Record<string, { titles: KidsDocument; stories: KidsDocument }>
}

export type KidsIndex = {
  series: {
    k: string
    h: {
      /** Episode in its series, from 1. */
      e: number
      /** Age from which it is told. */
      a: number
      /** Minutes to read it aloud. */
      m: number
      /** Number of pages. */
      n: number
      /** The page whose picture is the cover, from 1. */
      c: number
      /** The people met in it, as positions in `people`. */
      g: number[]
    }[]
  }[]
  /** `u` is the same person in the atlas. */
  people: { s: string; u?: string }[]
  /** The painted backgrounds of each period, with the series that stand on them. */
  periods: { bg: { s: string[] }[] }[]
  /** Each picture by its name (`p/noel-1-3`): its hash, then what the pages do not read. */
  files: Record<string, [hash: string, ...rest: unknown[]]>
}

export type KidsTitles = {
  periods: { t: string; d: string }[]
  series: Record<string, string>
  /** `w` warns a parent of what is hard in the story. */
  stories: Record<string, { t: string; r: string; w?: string }>
  people: Record<string, { n: string; d: string }>
}

export type KidsWords = {
  stories: Record<string, { p: string[]; q: string; x: [slug: string, ...words: string[]][] }>
  people: Record<string, { t: string[]; q?: string }>
}

/** A file of this format, or nothing when it is another version or not one at all. */
export const parseKidsFile = <T>(value: unknown): T | undefined => {
  const file = value as { format?: unknown; version?: unknown } | null
  return file?.format === FORMAT && file.version === VERSION ? (value as T) : undefined
}

export type KidsPerson = {
  key: string
  name: string
  subtitle: string
  /** The same person in the atlas. */
  entity?: string
  stories: KidsStory[]
}

export type KidsStory = {
  /** `<series>-<episode>`, the identity the application gives a story. */
  id: string
  /** Position among all the stories, in the order of the Bible's account. */
  index: number
  episode: number
  title: string
  reference: string
  age: number
  minutes: number
  pages: number
  /** The page whose picture is the cover, from 1. */
  cover: number
  warning?: string
  people: KidsPerson[]
  series: KidsSeries
}

export type KidsSeries = {
  key: string
  title: string
  period: string
  newTestament: boolean
  stories: KidsStory[]
}

export type KidsCatalog = {
  stories: KidsStory[]
  storyById: Map<string, KidsStory>
  series: KidsSeries[]
  people: KidsPerson[]
  periods: { title: string; subtitle: string; series: KidsSeries[] }[]
}

/** The catalogue of one language, from what no language changes and the titles of that one. */
export const buildKidsCatalog = (index: KidsIndex, titles: KidsTitles): KidsCatalog => {
  const people = index.people.map(({ s: key, u: entity }): KidsPerson => ({
    key,
    name: titles.people[key]!.n,
    subtitle: titles.people[key]!.d,
    ...(entity ? { entity } : {}),
    stories: [],
  }))
  const periodOf = new Map(
    index.periods.flatMap((period, at) =>
      period.bg.flatMap(({ s }) => s.map(key => [key, titles.periods[at]!.t] as const))
    )
  )
  const firstNew = index.series.findIndex(entry => entry.k === FIRST_OF_NEW_TESTAMENT)
  const stories: KidsStory[] = []
  const series = index.series.map((entry, position): KidsSeries => {
    const result: KidsSeries = {
      key: entry.k,
      title: titles.series[entry.k]!,
      period: periodOf.get(entry.k) ?? '',
      newTestament: position >= firstNew,
      stories: [],
    }
    for (const told of entry.h) {
      const id = `${entry.k}-${told.e}`
      const { t: title, r: reference, w: warning } = titles.stories[id]!
      const story: KidsStory = {
        id,
        index: stories.length,
        episode: told.e,
        title,
        reference,
        age: told.a,
        minutes: told.m,
        pages: told.n,
        cover: told.c,
        ...(warning ? { warning } : {}),
        people: told.g.map(at => people[at]!),
        series: result,
      }
      for (const person of story.people) person.stories.push(story)
      result.stories.push(story)
      stories.push(story)
    }
    return result
  })
  return {
    stories,
    storyById: new Map(stories.map(story => [story.id, story])),
    series,
    people,
    periods: index.periods.map((period, at) => ({
      title: titles.periods[at]!.t,
      subtitle: titles.periods[at]!.d,
      series: period.bg.flatMap(({ s }) =>
        s.flatMap(key => series.filter(candidate => candidate.key === key))
      ),
    })),
  }
}

/** How many stories make a person's page worth finding; under it, the page is a short card. */
const INDEXED_PERSON_STORIES = 3

export const isKidsPersonIndexed = ({ stories }: { stories: readonly unknown[] }): boolean =>
  stories.length >= INDEXED_PERSON_STORIES

// ---------- Search ----------

const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const wordsOf = (text: string): string[] =>
  fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

/** Every word asked starts a word of the text, whatever the accents: « eve » is not in « rêve ». */
const answers = (text: string, asked: readonly string[]): boolean => {
  const words = wordsOf(text)
  return asked.every(word => words.some(candidate => candidate.startsWith(word)))
}

/**
 * The stories and the people a reader's words name. A story whose title answers comes before
 * one that answers by its reference, its series or its people.
 */
export const searchKidsCatalog = (
  catalog: KidsCatalog,
  query: string
): { stories: KidsStory[]; people: KidsPerson[] } => {
  const asked = wordsOf(query)
  if (!asked.length) return { stories: [], people: [] }
  const byTitle = catalog.stories.filter(story => answers(story.title, asked))
  const titled = new Set(byTitle)
  const byRest = catalog.stories.filter(
    story =>
      !titled.has(story) &&
      answers(
        [
          story.title,
          story.reference,
          story.series.title,
          ...story.people.map(({ name }) => name),
        ].join(' '),
        asked
      )
  )
  return {
    stories: [...byTitle, ...byRest],
    people: catalog.people.filter(person => answers(person.name, asked)),
  }
}
