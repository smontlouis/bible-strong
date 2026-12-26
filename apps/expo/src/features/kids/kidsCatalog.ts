/** The catalogue of the children's stories as its folder serves it, and as the screens read it. */
export type Localized = [fr: string, en: string]

type RawStory = {
  /** Episode in its series, from 1. */
  e: number
  t: Localized
  r: Localized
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
  /** What to know before reading, for the few stories that need it. */
  w?: Localized
}

/**
 * [width, height, frames, columns, frames per second] of a sheet of drawings; for an animal that
 * walks, also how far its stride takes it, in its own widths per second.
 */
export type Atlas = [number, number, number, number, number, number?]
/** [sheet, mirrored, x, y, width, height] on the painted strip, in units of a 390-wide path. */
export type StripLoop = [string, 0 | 1, number, number, number, number]
/** A thing that lives beside the path after a series: `x` and `w` in % of the width. */
export type PathObject = { n: string; x: number; w: number; m: string; dy: number }

export type RawCatalog = {
  series: { k: string; t: Localized; h: RawStory[] }[]
  people: { s: string; n: Localized; d: Localized }[]
  periods: {
    t: Localized
    d: Localized
    bg: { f: string; c: string; s: string[]; water?: boolean }[]
  }[]
  objects: Record<string, PathObject[]>
  atlas: Record<string, Atlas>
  loops: StripLoop[]
}

export type KidsPerson = { slug: string; name: string; subtitle: string }

export type KidsStory = {
  id: string
  /** Position among all the stories, in the order of the Bible's account. */
  index: number
  episode: number
  title: string
  reference: string
  age: number
  minutes: number
  pages: number
  cover: number
  people: KidsPerson[]
  warning?: string
  series: KidsSeries
  /** What the search reads: title, reference, series and people, without accents. */
  haystack: string
}

export type KidsSeries = {
  key: string
  title: string
  stories: KidsStory[]
  minutes: number
  newTestament: boolean
  /** The background painted behind it, and its colour while the picture comes. */
  background: string
  color: string
}

export type KidsPeriod = { title: string; subtitle: string; series: KidsSeries[] }

export type KidsCatalog = {
  language: 0 | 1
  series: KidsSeries[]
  stories: KidsStory[]
  people: KidsPerson[]
  periods: KidsPeriod[]
  raw: RawCatalog
}

export type KidsStoryText = {
  p: Localized[]
  q: Localized
  /** The words of the text that name someone: [person, French words, English words]. */
  x: [number, string[], string[]][]
}

const FIRST_OF_NEW_TESTAMENT = 'noel'

export const searchable = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'")
    .toLowerCase()

export function buildCatalog(raw: RawCatalog, language: 0 | 1): KidsCatalog {
  const people = raw.people.map(person => ({
    slug: person.s,
    name: person.n[language],
    subtitle: person.d[language],
  }))
  const backgrounds = raw.periods.flatMap(period => period.bg)
  const firstNew = raw.series.findIndex(entry => entry.k === FIRST_OF_NEW_TESTAMENT)
  const stories: KidsStory[] = []
  const series = raw.series.map((entry, position) => {
    const background = backgrounds.find(candidate => candidate.s.includes(entry.k))
    const result: KidsSeries = {
      key: entry.k,
      title: entry.t[language],
      stories: [],
      minutes: entry.h.reduce((total, story) => total + story.m, 0),
      newTestament: position >= firstNew,
      background: `fond-${background?.f ?? '01'}`,
      color: background?.c ?? '#cfe3a6',
    }
    for (const story of entry.h) {
      const met = story.g.map(index => people[index])
      const item: KidsStory = {
        id: `${entry.k}-${story.e}`,
        index: stories.length,
        episode: story.e,
        title: story.t[language],
        reference: story.r[language],
        age: story.a,
        minutes: story.m,
        pages: story.n,
        cover: story.c,
        people: met,
        warning: story.w?.[language],
        series: result,
        haystack: searchable(
          [story.t[language], story.r[language], result.title, ...met.map(({ name }) => name)].join(
            ' '
          )
        ),
      }
      result.stories.push(item)
      stories.push(item)
    }
    return result
  })
  return {
    language,
    series,
    stories,
    people,
    periods: raw.periods.map(period => ({
      title: period.t[language],
      subtitle: period.d[language],
      series: period.bg.flatMap(entry =>
        entry.s.flatMap(key => series.filter(candidate => candidate.key === key))
      ),
    })),
    raw,
  }
}

const wordsOf = (text: string) =>
  text.split(/[\s'’‘"“”«»()[\].,:;!?/·–—-]+/).filter(word => word !== '')

/**
 * Every word of the search starts a word of the story, whatever the accents: « eve » is Eve, and
 * not the middle of « rêve ».
 */
export const matchesSearch = (story: KidsStory, query: string) => {
  const words = wordsOf(story.haystack)
  return wordsOf(searchable(query)).every(asked => words.some(word => word.startsWith(asked)))
}

/** A page cut around the first word that names each person, so a reader can tap it. */
export function splitNames(
  text: string,
  names: { person: KidsPerson; words: string[] }[]
): { text: string; person?: KidsPerson }[] {
  const entries = names
    .flatMap(({ person, words }) => words.map(word => ({ word, person })))
    .sort((a, b) => b.word.length - a.word.length)
  if (!entries.length) return [{ text }]
  const escaped = entries.map(({ word }) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const seen = new Set<KidsPerson>()
  // Splitting on a captured group leaves the names at the odd positions. The character before
  // and after is captured by hand: Hermes knows no `\p{L}` lookbehind on every version.
  const parts: { text: string; person?: KidsPerson }[] = []
  const pattern = new RegExp(escaped.join('|'), 'g')
  const letter = /[\p{L}]/u
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    if (letter.test(text[start - 1] ?? '') || letter.test(text[end] ?? '')) continue
    const person = entries.find(({ word }) => word === match[0])?.person
    if (!person || seen.has(person)) continue
    seen.add(person)
    if (start > last) parts.push({ text: text.slice(last, start) })
    parts.push({ text: match[0], person })
    last = end
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

export type PagePart = { text: string; person?: KidsPerson; sensitive?: boolean }

const SENSITIVE = /<sensible>([\s\S]*?)<\/sensible>/g
/** A mark left alone by a slip in the stories' files: it never shows. */
const STRAY_MARK = /<\/?sensible>/g

/**
 * A page's words, cut around the names to tap and around the hard sentences. The stories' files
 * put those between `<sensible>` marks, so a parent sees them coming or leaves them out.
 */
export function splitPage(
  marked: string,
  names: { person: KidsPerson; words: string[] }[],
  hideSensitive = false
): PagePart[] {
  let text = ''
  const passages: { start: number; end: number }[] = []
  const add = (piece: string) => (text += piece.replace(STRAY_MARK, ''))
  if (hideSensitive) {
    // The space before a passage goes with it, so the words around it meet as they should.
    add(marked.replace(new RegExp(`\\s*${SENSITIVE.source}`, 'g'), '').trim())
  } else {
    // A captured group: the hard sentences are at the odd positions.
    marked.split(SENSITIVE).forEach((piece, index) => {
      const start = text.length
      add(piece)
      if (index % 2) passages.push({ start, end: text.length })
    })
  }
  const parts: PagePart[] = []
  let start = 0
  // The names are looked for in the whole page, so each is marked once, in a passage or out of it.
  for (const { text: words, person } of splitNames(text, names)) {
    const end = start + words.length
    const cuts = passages.flatMap(passage => [passage.start, passage.end])
    const edges = [start, ...cuts.filter(cut => cut > start && cut < end), end]
    edges.slice(1).forEach((edge, index) => {
      const from = edges[index]
      const sensitive = passages.some(passage => from >= passage.start && edge <= passage.end)
      parts.push({ text: text.slice(from, edge), person, sensitive })
    })
    start = end
  }
  return parts
}
