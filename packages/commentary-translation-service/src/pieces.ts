import { decodeHTML } from 'entities'

/**
 * A section cut into pieces of text. Only their words go to the model: the blocks between them stay
 * here, and the tags inside them leave as numbered marks. What comes back can therefore hold no tag,
 * link or address that the original does not.
 */
export type Piece = {
  /** The words, with `<x1>…</x1>` around those a tag holds, and `<x2/>` for a tag alone. */
  text: string
  /** The tags behind the marks: opening and closing, or one alone. */
  tags: Record<string, [string, string?]>
}

/** What a section is made of, in order: markup kept as it is, or a piece. */
export type Part = string | Piece

const TAG = /<!--[\s\S]*?-->|<\/?[a-z](?:"[^"]*"|'[^']*'|[^"'>])*>/giu
const BLOCKS = new Set(
  'p div h1 h2 h3 h4 h5 h6 ul ol li dl dt dd blockquote hr table thead tbody tr td th list item lb'.split(
    ' '
  )
)
const VOIDS = new Set(['br', 'img', 'hr', 'lb'])

/** A run of text without blocks is cut at the end of a sentence, past this many letters. */
const LONG = 900
const SENTENCE_END = /[\p{Ll}\p{N})][.!?]["'”’»)\]]*\s+(?=["'“‘«([]*\p{Lu})/gu
/** `Comp. Rom. 3:2`, `St. Paul`: too short a word before a stop does not end a sentence. */
const ENDS_A_WORD = /\p{L}{5,}[.!?]["'”’»)\]]*\s+$/u

const LETTER = /\p{L}/u

type Token = { tag: string; name: string; closes: boolean } | { words: string }

const tokensOf = (html: string) => {
  const tokens: Token[] = []
  const words = (raw: string) => {
    if (raw) tokens.push({ words: decodeHTML(raw) })
  }
  let at = 0
  for (const match of html.matchAll(TAG)) {
    words(html.slice(at, match.index))
    const [tag] = match
    // The case is kept: some old works mark with `<FI>` what `<Fi>` ends.
    const name = /^<\/?([a-z][^\s/>]*)/iu.exec(tag)?.[1] ?? '!'
    tokens.push({ tag, name, closes: tag.startsWith('</') })
    at = match.index + tag.length
  }
  words(html.slice(at))
  return tokens
}

const escapeWords = (words: string) =>
  words.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;')

const rawOf = (token: Token) => ('tag' in token ? token.tag : escapeWords(token.words))

/** The tokens of a run, as a piece when they hold something to translate. */
const partsOf = (run: Token[]): Part[] => {
  const isBlank = (token: Token) => 'words' in token && !token.words.trim()
  let from = 0
  let to = run.length
  while (from < to && isBlank(run[from])) from += 1
  while (to > from && isBlank(run[to - 1])) to -= 1
  const before = run.slice(0, from).map(rawOf).join('')
  const after = run.slice(to).map(rawOf).join('')
  const inside = run.slice(from, to)
  if (!inside.some(token => 'words' in token && LETTER.test(token.words)))
    return [before + inside.map(rawOf).join('') + after].filter(Boolean)

  // Each closing tag is married to the last one of its name still open; the others stand alone.
  const mates = new Map<number, number>()
  const open: number[] = []
  inside.forEach((token, index) => {
    if ('words' in token) return
    if (!token.closes) {
      if (!VOIDS.has(token.name) && !token.tag.endsWith('/>')) open.push(index)
      return
    }
    const mate = open.findLastIndex(one => {
      const opened = inside[one]
      return 'tag' in opened && opened.name === token.name
    })
    if (mate < 0) return
    mates.set(open[mate], index).set(index, open[mate])
    open.splice(mate)
  })

  const tags: Piece['tags'] = {}
  const marks = new Map<number, string>()
  let count = 0
  const text = inside
    .map((token, index) => {
      if ('words' in token) return token.words
      const mate = mates.get(index)
      if (mate !== undefined && mate < index) return `</${marks.get(mate)}>`
      count += 1
      const mark = `x${count}`
      marks.set(index, mark)
      const end = mate === undefined ? undefined : inside[mate]
      tags[mark] = end && 'tag' in end ? [token.tag, end.tag] : [token.tag]
      return end ? `<${mark}>` : `<${mark}/>`
    })
    .join('')
  const [, head = '', body = '', foot = ''] = /^(\s*)([\s\S]*?)(\s*)$/u.exec(text) ?? []
  return [before + head, { text: body, tags }, foot + after].filter(Boolean)
}

/** Cuts the words of a run where its sentences end, once enough of them have passed. */
const cutLong = (run: Token[]) => {
  const runs: Token[][] = [[]]
  let length = 0
  let depth = 0
  for (const token of run) {
    if ('tag' in token) {
      if (!VOIDS.has(token.name) && !token.tag.endsWith('/>')) depth += token.closes ? -1 : 1
      runs[runs.length - 1].push(token)
      continue
    }
    let from = 0
    if (depth <= 0)
      for (const end of token.words.matchAll(SENTENCE_END)) {
        const at = end.index + end[0].length
        if (length + at - from < LONG || !ENDS_A_WORD.test(token.words.slice(from, at))) continue
        runs[runs.length - 1].push({ words: token.words.slice(from, at) })
        runs.push([])
        length = 0
        from = at
      }
    runs[runs.length - 1].push({ words: token.words.slice(from) })
    length += token.words.length - from
  }
  return runs
}

/** Whether what was said before a line break is over, so that the next line is another piece. */
const isOver = (run: Token[]) => {
  const said = run.map(token => ('words' in token ? token.words : '')).join('')
  return !said.trim() || /[.!?:;»”"')\]]\s*$/u.test(said)
}

export const partsOfSection = (html: string): Part[] => {
  const parts: Part[] = []
  let run: Token[] = []
  const close = () => {
    for (const one of cutLong(run)) parts.push(...partsOf(one))
    run = []
  }
  for (const token of tokensOf(html)) {
    const breaks =
      'tag' in token &&
      (BLOCKS.has(token.name.toLowerCase()) || (token.name.toLowerCase() === 'br' && isOver(run)))
    if (!breaks) {
      run.push(token)
      continue
    }
    close()
    parts.push(rawOf(token))
  }
  close()
  return parts
}

const MARK = /<(\/?)(x\d+)(\/?)>/gu
const lengthOf = (text: string) => text.replace(MARK, '').length

/** Whether a translation has far too few or too many words to be that of this piece. */
export const isOutOfSize = ({ text }: Piece, translated: string) => {
  const before = lengthOf(text)
  const after = lengthOf(translated)
  // A few words may double; a title never becomes a paragraph.
  return after > before * 2.5 + 40 || (before > 100 && after < before * 0.4)
}

/**
 * The HTML of a translated piece, or nothing when it cannot be trusted: a mark lost, doubled or
 * crossed with another, or a size that is not its own.
 */
export const restored = (piece: Piece, translated: string): string | undefined => {
  const { tags } = piece
  if (!LETTER.test(translated.replace(MARK, ''))) return undefined
  if (isOutOfSize(piece, translated)) return undefined
  const left = new Set(Object.keys(tags))
  const open: string[] = []
  let html = ''
  let at = 0
  for (const mark of translated.matchAll(MARK)) {
    html += escapeWords(translated.slice(at, mark.index))
    at = mark.index + mark[0].length
    const [, closes, name, alone] = mark
    const tag = tags[name]
    if (!tag) return undefined
    if (closes) {
      if (open.pop() !== name) return undefined
      html += tag[1]
      continue
    }
    if (!left.delete(name) || !alone !== (tag[1] !== undefined)) return undefined
    if (!alone) open.push(name)
    html += tag[0]
  }
  if (left.size || open.length) return undefined
  return html + escapeWords(translated.slice(at))
}
