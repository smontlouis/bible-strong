import {
  searchUserItems,
  selectItemsForPassage,
  type UserItemsPassage,
} from '~features/userItems/selectUserItems'
import type { UserItem, UserItemKind } from '~features/userItems/userItems'
import verseToReference from '~helpers/verseToReference'
import type { ReadingContext } from './conversations'

/**
 * The reader's own notes, highlights, studies and links that Strobi may read during one answer
 * (ADR-0113 and ADR-0114 of the service): a list of the items on the open passage goes with the
 * question in full (the selected verses first, then the rest of the chapter, titles only past the
 * budget), and the model reads the others, or searches the rest, with search_personal_notes, which
 * the app runs. Everything is cut to fit.
 */
export const PERSONAL_CONTEXT_LIMITS = {
  /** Characters of one item's text. */
  itemChars: 1500,
  /** Characters of the list sent with the question, and of one search result (the service accepts 8,000). */
  totalChars: 7000,
  /** Items of the open passage listed with the question. */
  passageItems: 20,
  /** Items found by the words of one search. */
  searchItems: 8,
} as const

/** The open passage, and the verses the reader selected in it (listed first). */
export type PersonalPassage = UserItemsPassage & { focusVerseKeys?: string[] }

export type PersonalContextLimits = { [K in keyof typeof PERSONAL_CONTEXT_LIMITS]: number }

export type PersonalContextRef = {
  /** Short id the answer cites (`p1`), stable within one question only. */
  id: string
  /** The item's key (`note:…`), to open or check what was cited. */
  key: string
}

const KIND_LABELS: Record<UserItemKind, string> = {
  note: 'Note',
  wordAnnotation: 'Annotation de mots',
  study: 'Étude',
  link: 'Lien',
  highlight: 'Surlignage',
  bookmark: 'Signet',
}

const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim()

/** The text as plain lines: control characters gone, blank lines folded. */
const plain = (value: string) =>
  value

    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()

const cut = (value: string, max: number) =>
  value.length <= max ? value : `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`

const day = (milliseconds: number) =>
  milliseconds > 0 ? new Date(milliseconds).toISOString().slice(0, 10) : ''

const reference = (item: UserItem) => {
  if (item.verseKeys.length) return verseToReference(item.verseKeys)
  if (item.chapterKey) {
    const [bookNum, chapterNum] = item.chapterKey.split('-').map(Number)
    return verseToReference({ bookNum, chapterNum })
  }
  return ''
}

function formatItem(id: string, item: UserItem, itemChars: number): string {
  const head = [
    `[${id}] ${KIND_LABELS[item.kind]}`,
    reference(item),
    day(item.date),
    item.color
      ? `couleur ${item.color.name ? `« ${oneLine(item.color.name)} »` : item.color.id}`
      : '',
    item.tags.length ? `tags : ${item.tags.map(oneLine).join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
  // A highlight's title is its colour's name, already in the head; a word annotation's, its words.
  const title = item.kind === 'highlight' ? '' : oneLine(item.title)
  const text =
    itemChars <= 0 || item.kind === 'wordAnnotation' || item.kind === 'highlight'
      ? ''
      : plain(item.text)
  return [
    head,
    title ? `${item.kind === 'wordAnnotation' ? 'Mots' : 'Titre'} : ${cut(title, 200)}` : '',
    text ? cut(text, itemChars) : '',
  ]
    .filter(Boolean)
    .join('\n')
}

export type PersonalSearchArgs = { query?: string; ids?: string[] }

export type PersonalSession = {
  /** What goes with the question: the items of the open passage, in full while they fit. */
  listing: string | null
  /** The search the model asks for, run here; its items keep the ids they already have. */
  search: (args: PersonalSearchArgs) => string
  /** Every item numbered so far in this answer, to point its citations at them. */
  refs: () => PersonalContextRef[]
}

const LOADING = 'Les données du compte se chargent encore : des éléments peuvent manquer.'

/**
 * The reader's own material for one answer. Items are numbered `p1`, `p2`… once, the first time
 * they are listed or found, so the list and every search of the answer agree.
 */
export function createPersonalSession({
  items,
  passage = {},
  syncComplete = true,
  limits = PERSONAL_CONTEXT_LIMITS,
}: {
  items: UserItem[]
  /** What the reader is looking at, and the verses they selected in it. */
  passage?: PersonalPassage
  /** False while the account's data are still loading: absence then proves nothing. */
  syncComplete?: boolean
  limits?: PersonalContextLimits
}): PersonalSession {
  const refs: PersonalContextRef[] = []
  const ids = new Map<string, string>()
  const byId = new Map<string, UserItem>()
  const idOf = (item: UserItem) => {
    let id = ids.get(item.key)
    if (!id) {
      id = `p${refs.length + 1}`
      ids.set(item.key, id)
      byId.set(id, item)
      refs.push({ id, key: item.key })
    }
    return id
  }

  // The open chapter goes in full, the selected verses first; what does not fit is listed by
  // title, to read with search_personal_notes (ids).
  const focus = new Set(passage.focusVerseKeys ?? [])
  const inFocus = (item: UserItem) => item.verseKeys.some(key => focus.has(key))
  const onPassage = selectItemsForPassage(items, passage)
  const ordered = focus.size
    ? [...onPassage.filter(inFocus), ...onPassage.filter(item => !inFocus(item))]
    : onPassage
  const blocks: string[] = []
  let size = 0
  for (const item of ordered.slice(0, limits.passageItems)) {
    const id = ids.get(item.key) ?? `p${refs.length + 1}`
    const block = [limits.itemChars, 0]
      .map(chars => formatItem(id, item, chars))
      .find(text => size + text.length + 2 <= limits.totalChars)
    if (!block) break
    idOf(item)
    size += block.length + 2
    blocks.push(block)
  }
  const listing = blocks.length
    ? [
        focus.size
          ? 'Sur le passage ouvert (versets sélectionnés en premier)'
          : 'Sur le passage ouvert',
        '',
        blocks.join('\n\n'),
        ...(ordered.length > blocks.length
          ? ['', `Et ${ordered.length - blocks.length} autres sur ce passage.`]
          : []),
        ...(syncComplete ? [] : ['', LOADING]),
      ].join('\n')
    : null

  const search = ({ query, ids: wanted = [] }: PersonalSearchArgs) => {
    const chosen = [
      ...wanted.flatMap(id => byId.get(id) ?? []),
      ...(query ? searchUserItems(items, query, limits.searchItems) : []),
    ].filter((item, index, all) => all.findIndex(other => other.key === item.key) === index)
    const blocks: string[] = []
    let size = 0
    for (const item of chosen) {
      const block = formatItem(idOf(item), item, limits.itemChars)
      if (size + block.length + 2 > limits.totalChars) break
      size += block.length + 2
      blocks.push(block)
    }
    if (!blocks.length) return syncComplete ? '' : LOADING
    return [...blocks, ...(syncComplete ? [] : [LOADING])].join('\n\n')
  }

  return { listing, search, refs: () => [...refs] }
}

/**
 * The passage of a reading context, from its validated identifiers: its whole chapter, with the
 * verses it names in focus. A page about no chapter (a dictionary entry, a book introduction) has
 * none: only the words of the question then find the reader's material.
 */
export function personalPassageOf(context: ReadingContext | null | undefined): PersonalPassage {
  const active = context?.activeContext
  const book = Number(active?.book),
    chapter = Number(active?.chapter)
  if (!Number.isInteger(book) || !Number.isInteger(chapter) || book < 1 || chapter < 1) return {}
  const chapterKeys = [`${book}-${chapter}`]
  const start = Number(active?.startVerse),
    end = Number(active?.endVerse ?? active?.startVerse)
  if (
    Number.isInteger(start) &&
    start >= 1 &&
    Number.isInteger(end) &&
    end >= start &&
    end - start < 200
  )
    return {
      chapterKeys,
      focusVerseKeys: Array.from(
        { length: end - start + 1 },
        (_, i) => `${book}-${chapter}-${start + i}`
      ),
    }
  return { chapterKeys }
}
