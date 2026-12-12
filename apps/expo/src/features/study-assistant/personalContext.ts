import {
  searchUserItems,
  selectItemsForPassage,
  type UserItemsPassage,
} from '~features/userItems/selectUserItems'
import type { UserItem, UserItemKind } from '~features/userItems/userItems'
import verseToReference from '~helpers/verseToReference'
import type { ReadingContext } from './conversations'

/**
 * The reader's own notes, highlights, studies and links that Strobi may read with a question,
 * cut to fit. Nothing here is sent yet: the agreement, the Premium check and the contract come
 * with the next step (design doc « Strobi et les données de l'utilisateur »).
 */
export const PERSONAL_CONTEXT_LIMITS = {
  /** Characters of one item's text. */
  itemChars: 1500,
  /** Characters of the whole block. */
  totalChars: 6000,
  /** Items of the open passage. */
  passageItems: 12,
  /** Items found by the words of the question. */
  searchItems: 8,
} as const

export type PersonalContextLimits = { [K in keyof typeof PERSONAL_CONTEXT_LIMITS]: number }

export type PersonalContextRef = {
  /** Short id the answer cites (`p1`), stable within one question only. */
  id: string
  /** The item's key (`note:…`), to open or check what was cited. */
  key: string
}

export type PersonalContext = {
  text: string
  refs: PersonalContextRef[]
  /** Some items or some text were left out to stay within the limits. */
  truncated: boolean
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
  const text = item.kind === 'wordAnnotation' || item.kind === 'highlight' ? '' : plain(item.text)
  return [
    head,
    title ? `${item.kind === 'wordAnnotation' ? 'Mots' : 'Titre'} : ${cut(title, 200)}` : '',
    text ? cut(text, itemChars) : '',
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * The block of the reader's own material for one question: first what is attached to the open
 * passage, then what the words of the question find elsewhere, each item numbered `p1`, `p2`… in
 * that order. Returns null when nothing fits.
 */
export function buildPersonalContext({
  items,
  passage = {},
  question,
  syncComplete = true,
  limits = PERSONAL_CONTEXT_LIMITS,
}: {
  items: UserItem[]
  /** What the reader is looking at: its verses, or its whole chapters. */
  passage?: UserItemsPassage
  question: string
  /** False while the account's data are still loading: absence then proves nothing. */
  syncComplete?: boolean
  limits?: PersonalContextLimits
}): PersonalContext | null {
  const onPassage = selectItemsForPassage(items, passage)
  const passageKeys = new Set(onPassage.map(item => item.key))
  const found = searchUserItems(
    items.filter(item => !passageKeys.has(item.key)),
    question,
    limits.searchItems
  )
  const sections: { title: string; items: UserItem[]; dropped: number }[] = [
    {
      title: 'Sur le passage ouvert',
      items: onPassage.slice(0, limits.passageItems),
      dropped: Math.max(0, onPassage.length - limits.passageItems),
    },
    { title: 'Trouvé ailleurs pour cette question', items: found, dropped: 0 },
  ]

  const refs: PersonalContextRef[] = []
  const parts: string[] = []
  let truncated = sections.some(section => section.dropped > 0)
  let size = 0

  for (const section of sections) {
    const blocks: string[] = []
    for (const item of section.items) {
      const id = `p${refs.length + 1}`
      const block = formatItem(id, item, limits.itemChars)
      if (plain(item.text).length > limits.itemChars) truncated = true
      // The section's title and the blank lines count too.
      const cost = block.length + 2 + (blocks.length ? 0 : section.title.length + 2)
      if (size + cost > limits.totalChars) {
        truncated = true
        continue
      }
      size += cost
      blocks.push(block)
      refs.push({ id, key: item.key })
    }
    if (blocks.length) parts.push(`${section.title}\n\n${blocks.join('\n\n')}`)
  }

  if (!refs.length) return null
  if (!syncComplete)
    parts.push('Les données du compte se chargent encore : des éléments peuvent manquer.')
  return { text: parts.join('\n\n'), refs, truncated }
}

/**
 * The passage of a reading context, from its validated identifiers: its verses when it names
 * them, else its whole chapter. A page about no chapter (a dictionary entry, a book introduction)
 * has none: only the words of the question then find the reader's material.
 */
export function personalPassageOf(context: ReadingContext | null | undefined): UserItemsPassage {
  const active = context?.activeContext
  const book = Number(active?.book),
    chapter = Number(active?.chapter)
  if (!Number.isInteger(book) || !Number.isInteger(chapter) || book < 1 || chapter < 1) return {}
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
      verseKeys: Array.from(
        { length: end - start + 1 },
        (_, i) => `${book}-${chapter}-${start + i}`
      ),
    }
  return { chapterKeys: [`${book}-${chapter}`] }
}
