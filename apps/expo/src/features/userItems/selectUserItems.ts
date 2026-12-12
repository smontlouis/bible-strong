import { removeAccents } from '~features/search/shared/searchFuzzy'
import type { UserItem, UserItemKind } from './userItems'

/** The order in which kinds are offered when several touch the same passage: words first. */
const KIND_ORDER: Record<UserItemKind, number> = {
  note: 0,
  wordAnnotation: 1,
  study: 2,
  link: 3,
  highlight: 4,
  bookmark: 5,
}

const byKindThenRecent = (left: UserItem, right: UserItem) =>
  KIND_ORDER[left.kind] - KIND_ORDER[right.kind] || right.date - left.date

const chapterOf = (verseKey: string) => verseKey.split('-').slice(0, 2).join('-')

/** A passage: some verses, or whole chapters (`book-chapter`). */
export type UserItemsPassage = { verseKeys?: string[]; chapterKeys?: string[] }

/**
 * The items attached to the passage, or bookmarking one of its chapters, notes first, then the
 * most recent.
 */
export function selectItemsForPassage(items: UserItem[], passage: UserItemsPassage): UserItem[] {
  const verses = new Set(passage.verseKeys ?? [])
  const wholeChapters = new Set(passage.chapterKeys ?? [])
  if (!verses.size && !wholeChapters.size) return []
  const chapters = new Set([...wholeChapters, ...[...verses].map(chapterOf)])
  return items
    .filter(
      item =>
        item.verseKeys.some(key => verses.has(key) || wholeChapters.has(chapterOf(key))) ||
        (!!item.chapterKey && chapters.has(item.chapterKey))
    )
    .sort(byKindThenRecent)
}

// Words that say nothing of what is sought, in the two languages of the app.
const STOP_WORDS = new Set(
  (
    'alors aussi autre avant avec avoir cela celle celui cette ceux chez comme comment dans des ' +
    'donc dont elle elles encore entre est etait etre fait faire leur leurs mais meme mes moi mon ' +
    'nos notre nous ont par pas peut plus pour pourquoi quand que quel quelle quels quelles qui ' +
    'quoi sans ses son sont sous sur tes ton tous tout toute toutes tres une vers vos votre vous ' +
    'avais avait ecrit note notes etude etudes verset versets surligne surlignes ' +
    'about after also and are been but can did does for from had has have her his how its just ' +
    'more not now our out she that the their them then there these they this was were what when ' +
    'where which who why will with wrote you your note notes study studies verse verses'
  ).split(' ')
)

const normalize = (value: string) => removeAccents(value).toLowerCase()

/** A plural's last letter: « grâces » finds « grâce » (French and English). */
const singular = (word: string) =>
  word.length >= 5 && /[sx]$/.test(word) ? word.slice(0, -1) : word

/** The searched words of a question: at least three letters, without the common ones. */
export function queryTerms(query: string): string[] {
  return [
    ...new Set(
      normalize(query)
        .split(/[^\p{L}\p{N}]+/u)
        .filter(word => word.length >= 3 && !STOP_WORDS.has(word))
        .map(singular)
    ),
  ]
}

const wordsOf = (value: string) =>
  normalize(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

/** Whether a word of the text starts with the term: « grace » finds « grâces », not « disgrâce ». */
const matches = (words: string[], term: string) => words.some(word => word.startsWith(term))

/**
 * The items whose words hold the terms of a question, best first: a term found in the title, a
 * tag or the colour's name counts twice as much as one found in the text. Items holding none of
 * the terms are left out.
 */
export function searchUserItems(items: UserItem[], query: string, limit = 8): UserItem[] {
  const terms = queryTerms(query)
  if (!terms.length || limit <= 0) return []
  const scored: { item: UserItem; score: number }[] = []
  for (const item of items) {
    const heading = wordsOf([item.title, ...item.tags, item.color?.name || ''].join(' '))
    const body = wordsOf(item.text)
    let score = 0
    for (const term of terms) {
      if (matches(heading, term)) score += 2
      else if (matches(body, term)) score += 1
    }
    if (score > 0) scored.push({ item, score })
  }
  return scored
    .sort((left, right) => right.score - left.score || byKindThenRecent(left.item, right.item))
    .slice(0, limit)
    .map(({ item }) => item)
}
