export type KidsPagePart = {
  text: string
  /** The person these words name, to link. */
  person?: string
  /** A hard sentence, which a parent can hide. */
  hard?: true
}

const HARD = /<sensible>([\s\S]*?)<\/sensible>/gu
/** A mark left alone by a slip in the stories' files: it never shows. */
const STRAY_MARK = /<\/?sensible>/gu
const LETTER = /\p{L}/u

/** A page without its hard sentences, for what quotes a story out of it. */
export const gentleKidsPage = (marked: string): string =>
  marked
    .replace(new RegExp(`\\s*${HARD.source}`, 'gu'), '')
    .replace(STRAY_MARK, '')
    .trim()

type Named = { start: number; end: number; person: string }

// The first words that name each person, whole: `Adam` is not in `Adama`.
const findNames = (text: string, names: readonly [slug: string, ...words: string[]][]): Named[] => {
  const entries = names
    .flatMap(([person, ...words]) => words.map(word => ({ word, person })))
    .sort((left, right) => right.word.length - left.word.length)
  if (!entries.length) return []
  const pattern = new RegExp(
    entries.map(({ word }) => word.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')).join('|'),
    'gu'
  )
  const seen = new Set<string>()
  const found: Named[] = []
  for (const match of text.matchAll(pattern)) {
    const start = match.index
    const end = start + match[0].length
    if (LETTER.test(text[start - 1] ?? '') || LETTER.test(text[end] ?? '')) continue
    const person = entries.find(({ word }) => word === match[0])?.person
    if (!person || seen.has(person)) continue
    seen.add(person)
    found.push({ start, end, person })
  }
  return found
}

/** A page cut around the first mention of each person and around its hard sentences. */
export const splitKidsPage = (
  marked: string,
  names: readonly [slug: string, ...words: string[]][]
): KidsPagePart[] => {
  let text = ''
  const hard: { start: number; end: number }[] = []
  // A captured group: the hard sentences are at the odd positions.
  marked.split(HARD).forEach((piece, at) => {
    const start = text.length
    text += piece.replace(STRAY_MARK, '')
    if (at % 2) hard.push({ start, end: text.length })
  })
  const named = findNames(text, names)
  const edges = [
    ...new Set([0, text.length, ...[...hard, ...named].flatMap(({ start, end }) => [start, end])]),
  ].sort((left, right) => left - right)
  return edges.slice(1).map((end, at): KidsPagePart => {
    const start = edges[at]!
    const holds = (span: { start: number; end: number }) => start >= span.start && end <= span.end
    const person = named.find(holds)?.person
    return {
      text: text.slice(start, end),
      ...(person ? { person } : {}),
      ...(hard.some(holds) ? { hard: true as const } : {}),
    }
  })
}
