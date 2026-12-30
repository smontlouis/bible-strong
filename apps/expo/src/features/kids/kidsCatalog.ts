import type { KidsIndex, KidsTitles } from './kidsFormat'

/**
 * [width, height, frames, columns, frames per second] of a sheet of drawings; for an animal that
 * walks, also how far its stride takes it, in its own widths per second.
 */
export type Atlas = [number, number, number, number, number, number?]
/** [sheet, mirrored, x, y, width, height] on the painted strip, in units of a 390-wide path. */
export type StripLoop = [string, 0 | 1, number, number, number, number]
/** A thing that lives beside the path after a series: `x` and `w` in % of the width. */
export type PathObject = { n: string; x: number; w: number; m: string; dy: number }

/** `entity` is the same person in the app's own Bible dictionary. */
export type KidsPerson = { slug: string; name: string; subtitle: string; entity?: string }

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
  series: KidsSeries[]
  stories: KidsStory[]
  people: KidsPerson[]
  periods: KidsPeriod[]
  /** The painted path: its backgrounds, what lives beside it, its loops. */
  scenery: Pick<KidsIndex, 'periods' | 'objects' | 'atlas' | 'loops'>
}

const FIRST_OF_NEW_TESTAMENT = 'noel'

export const searchable = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'")
    .toLowerCase()

/** The catalogue as the screens read it, from what no language changes and one language's titles. */
export function buildCatalog(index: KidsIndex, titles: KidsTitles): KidsCatalog {
  const people = index.people.map(({ s: slug, u: entity }) => ({
    slug,
    name: titles.people[slug].n,
    subtitle: titles.people[slug].d,
    entity,
  }))
  const backgrounds = index.periods.flatMap(period => period.bg)
  const firstNew = index.series.findIndex(entry => entry.k === FIRST_OF_NEW_TESTAMENT)
  const stories: KidsStory[] = []
  const series = index.series.map((entry, position) => {
    const background = backgrounds.find(candidate => candidate.s.includes(entry.k))
    const result: KidsSeries = {
      key: entry.k,
      title: titles.series[entry.k],
      stories: [],
      minutes: entry.h.reduce((total, story) => total + story.m, 0),
      newTestament: position >= firstNew,
      background: `fond-${background?.f ?? '01'}`,
      color: background?.c ?? '#cfe3a6',
    }
    for (const story of entry.h) {
      const id = `${entry.k}-${story.e}`
      const { t: title, r: reference, w: warning } = titles.stories[id]
      const met = story.g.map(at => people[at])
      const item: KidsStory = {
        id,
        index: stories.length,
        episode: story.e,
        title,
        reference,
        age: story.a,
        minutes: story.m,
        pages: story.n,
        cover: story.c,
        people: met,
        warning,
        series: result,
        haystack: searchable(
          [title, reference, result.title, ...met.map(({ name }) => name)].join(' ')
        ),
      }
      result.stories.push(item)
      stories.push(item)
    }
    return result
  })
  const { periods, objects, atlas, loops } = index
  return {
    series,
    stories,
    people,
    periods: periods.map((period, at) => ({
      title: titles.periods[at].t,
      subtitle: titles.periods[at].d,
      series: period.bg.flatMap(entry =>
        entry.s.flatMap(key => series.filter(candidate => candidate.key === key))
      ),
    })),
    scenery: { periods, objects, atlas, loops },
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

/** How many characters of the page shown its first words take: the voice's words, hidden or not. */
export function saidLength(marked: string, words: number, hideSensitive = false) {
  if (words <= 0) return 0
  const all = [...marked.matchAll(/\S+/g)].filter(([word]) => word.replace(STRAY_MARK, ''))
  const last = all[Math.min(words, all.length) - 1]
  if (!last) return 0
  const said = marked.slice(0, last.index + last[0].length)
  // A passage begun is hidden as well as one that is over.
  const shown = hideSensitive ? said.replace(/\s*<sensible>[\s\S]*?(<\/sensible>|$)/g, '') : said
  return shown.replace(STRAY_MARK, '').length
}

/** The words of a page as the voice says them, what stands between two spaces, hard ones too. */
export const spokenWords = (marked: string) =>
  (marked.match(/\S+/g) ?? []).map(word => word.replace(STRAY_MARK, '')).filter(word => word)

/** As they are told: too short to be worth going to alone. */
const SHORT_SENTENCE = 4

/** The words of a page its sentences begin at; the shortest go with the one before them. */
export function sentenceStarts(marked: string) {
  const words = spokenWords(marked)
  const starts = [0]
  /** The real words since the last beginning: a mark alone, after a space as in French, is none. */
  let said = 0
  words.forEach((word, index) => {
    const real = /[\p{L}\p{N}]/u.test(word)
    const begins = real || /^[«“„¿¡—–]/.test(word)
    if (begins && said >= SHORT_SENTENCE) {
      if (/[.!?…][\s"'’»”“)]*$/.test(words.slice(0, index).join(' '))) {
        starts.push(index)
        said = 0
      }
    }
    if (real) said += 1
  })
  return starts
}

/** The characters the sentence of the last word said takes on the page; none before the first. */
export const saidSentence = (
  marked: string,
  words: number,
  hideSensitive = false
): [from: number, to: number] => {
  if (words <= 0) return [0, 0]
  const starts = sentenceStarts(marked)
  const current = starts.findLastIndex(start => start < words)
  const from = saidLength(marked, starts[current], hideSensitive)
  return [
    // The space before it is not lit.
    from && from + 1,
    saidLength(marked, starts[current + 1] ?? Infinity, hideSensitive),
  ]
}

/** The same parts, cut where the voice is and around the sentence it says. */
export const splitSaid = (
  parts: PagePart[],
  length: number,
  [from, to]: [from: number, to: number] = [0, 0]
) => {
  let start = 0
  return parts.flatMap(part => {
    const end = start + part.text.length
    const cuts = [from, length, to].filter(cut => cut > start && cut < end).sort((a, b) => a - b)
    const edges = [start, ...new Set(cuts), end]
    const first = start
    start = end
    return edges.slice(1).map((edge, index) => ({
      ...part,
      text: part.text.slice(edges[index] - first, edge - first),
      said: edge <= length,
      current: edges[index] >= from && edge <= to,
    }))
  })
}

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
