/**
 * Verse numbering systems and the conversion of verse references between them, through the
 * Paratext `org` numbering as pivot (docs/adr/0120-name-every-versification-and-convert-verse-keys-through-org.md).
 *
 * A versification is a Paratext table, optionally followed by Bible Strong overlays that list
 * only what differs. Only the 66 books of the Protestant canon are described for now: a verse
 * of another book has no correspondence.
 *
 * The module loads nothing and reads no network: the app, the site, the Resource service and
 * the study assistant use the same tables online and offline.
 */
import { expandVrsMapping, type VrsTable, type VrsVerse } from './versification/vrsParser'
import type {
  BibleStrongOverlayId,
  ParatextTableId,
  VersificationTables,
} from './versification/versificationSources'
import compiledTables from './versification/tables.json'
import type { VersificationId } from './versification/versificationIds'
import { BIBLE_VERSIFICATIONS, RESOURCE_VERSIFICATIONS } from './versification/declarations'

export { VERSIFICATION_ID_LIST, type VersificationId } from './versification/versificationIds'
export {
  BIBLE_VERSIFICATIONS,
  KNOWN_COVERAGE_DIFFERENCES,
  RESOURCE_VERSIFICATIONS,
} from './versification/declarations'

/** The numbering every conversion goes through, and the one new internal keys are written in. */
export const PIVOT_VERSIFICATION = 'org' satisfies VersificationId

export interface VerseRef {
  book: number
  chapter: number
  verse: number
}

export interface VerseCorrespondence {
  /** The corresponding verses in canonical order; empty when the verse has no equivalent. */
  verses: VerseRef[]
  /** True when exactly one verse corresponds, and it corresponds to that verse alone. */
  exact: boolean
}

export interface VerseRange {
  start: VerseRef
  end: VerseRef
}

interface VersificationDefinition {
  table: ParatextTableId
  /** The Bibles of this numbering have no verse 0: a Psalm title belongs to verse 1. */
  foldPsalmTitlesIntoVerse1?: boolean
  overlays?: readonly BibleStrongOverlayId[]
}

const DEFINITIONS: Record<VersificationId, VersificationDefinition> = {
  org: { table: 'org' },
  'bs-eng': { table: 'eng', foldPsalmTitlesIntoVerse1: true, overlays: ['eng-fixes', 'bs-eng'] },
  'bs-kjv': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv'],
  },
  'bs-nrsv': { table: 'eng', overlays: ['eng-fixes', 'bs-nrsv'] },
  // The French Protestant Bibles number some books as org and others as the English Bibles;
  // their Psalms are numbered as org (titles are verses), so org takes the fewest lines.
  'bs-neg79': { table: 'org', overlays: ['bs-neg79'] },
  'bs-ost': { table: 'org', overlays: ['bs-ost'] },
  // Martin differs from Ostervald in a few chapters only.
  'bs-fmar': { table: 'org', overlays: ['bs-ost', 'bs-fmar'] },
  // Lausanne follows the KJV except in Joel, Mark 9-10 and 3 John.
  'bs-lau': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv', 'bs-lau'],
  },
  // Modern English Bibles: bs-eng but a chapter or two, or rows that stand for several verses.
  'bs-esv': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-esv'],
  },
  // The World English Bible follows the KJV except for the doxology of Romans, at 14:24-26.
  'bs-web': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv', 'bs-web'],
  },
  'bs-gnt': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-gnt'],
  },
  'bs-cev': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-cev'],
  },
  'bs-niv': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-niv'],
  },
  'bs-gw': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-gw'],
  },
  'bs-csb': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-csb'],
  },
  'bs-net': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-net'],
  },
  'bs-easy': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-easy'],
  },
  // The French common-language Bibles number as org, with rows that stand for several verses.
  'bs-bfc': { table: 'org', overlays: ['bs-bfc'] },
  'bs-nfc': { table: 'org', overlays: ['bs-nfc'] },
  'bs-pdv': { table: 'org', overlays: ['bs-pdv'] },
  // Bibles numbered as org but in a few chapters.
  'bs-tlv': { table: 'org', overlays: ['bs-tlv'] },
  'bs-del': { table: 'org', overlays: ['bs-del'] },
  'bs-chu': { table: 'org', overlays: ['bs-chu'] },
  'bs-sblgnt': { table: 'org', overlays: ['bs-sblgnt'] },
  'bs-pov': { table: 'org', overlays: ['bs-pov'] },
  // The Vulgate and the Septuagint, books 1-66 only: additions and books outside them have no
  // equivalent (decided 2026-11-27).
  'clementine-vulgate': { table: 'vul', foldPsalmTitlesIntoVerse1: true, overlays: ['bs-vul'] },
  'theotex-septuagint': { table: 'lxx', foldPsalmTitlesIntoVerse1: true, overlays: ['bs-lxx'] },
  'bible-strong-catholic-extended-esther-daniel': { table: 'org', overlays: ['bs-bcc'] },
  // The néo-Crampon Libre: Crampon's numbering where it differs from org, in fewer chapters.
  'bs-ncl': { table: 'org', overlays: ['bs-ncl'] },
  // The Douay-Rheims: the Clementine numbering, apart where the English keeps verses apart.
  'bs-dra': { table: 'vul', foldPsalmTitlesIntoVerse1: true, overlays: ['bs-vul', 'bs-dra'] },
  // The Reina-Valera 1909 in the KJV's slots, the Spanish numbering kept in twelve places.
  'bs-rv1909': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv', 'bs-rv1909'],
  },
  // eBible.org's Bibles of issue #663 (waves 2 and 3) whose numbering is their own: each overlay is
  // written by aligning the text with a Bible of the same language (or from its grouped rows).
  'bs-gnv': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv', 'bs-gnv'],
  },
  'bs-tkw1906': {
    table: 'org',
    overlays: ['bs-tkw1906'],
  },
  'bs-elbbk': {
    table: 'org',
    overlays: ['bs-elbbk'],
  },
  'bs-dio1885': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv', 'bs-dio1885'],
  },
  'bs-opw': {
    table: 'org',
    overlays: ['bs-ost', 'bs-opw'],
  },
  'bs-opv': {
    table: 'org',
    overlays: ['bs-ost', 'bs-opv'],
  },
  'bs-nbg51': {
    table: 'org',
    overlays: ['bs-ost', 'bs-nbg51'],
  },
  'bs-ojb': {
    table: 'org',
    overlays: ['bs-ojb'],
  },
  'bs-nbvpt': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv', 'bs-nbvpt'],
  },
  'bs-ulb': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-ulb'],
  },
  'bs-nbves': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv', 'bs-nbves'],
  },
  'bs-pdpt': {
    table: 'eng',
    overlays: ['eng-fixes', 'bs-nrsv', 'bs-pdpt'],
  },
  'bs-t4t': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-t4t'],
  },
  'bs-v1602p': {
    table: 'eng',
    foldPsalmTitlesIntoVerse1: true,
    overlays: ['eng-fixes', 'bs-eng', 'bs-kjv', 'bs-v1602p'],
  },
}

export const VERSIFICATION_IDS = Object.keys(DEFINITIONS) as VersificationId[]

export const isVersificationId = (value: string): value is VersificationId =>
  Object.prototype.hasOwnProperty.call(DEFINITIONS, value)

/**
 * The chapters, keyed `book-chapter`, of books 1 to 66 where a Bible's last verse numbers differ
 * from versification `id`: `lastVersesByBook` gives, for each book the Bible carries, the last
 * verse of chapters 1, 2, … (a missing chapter is `undefined`). A chapter the table has and the
 * Bible lacks counts as a difference.
 */
export const coverageDifferences = (
  id: VersificationId,
  lastVersesByBook: Readonly<Record<string, readonly (number | undefined)[]>>
): string[] => {
  const differences: string[] = []
  for (const [bookKey, lastVerses] of Object.entries(lastVersesByBook)) {
    const book = Number(bookKey)
    if (!Number.isInteger(book) || book < 1 || book > 66) continue
    let chapterCount = lastVerses.length
    while (lastVerseOfChapter(id, book, chapterCount + 1) !== undefined) chapterCount++
    for (let chapter = 1; chapter <= chapterCount; chapter++) {
      if (lastVerses[chapter - 1] !== lastVerseOfChapter(id, book, chapter)) {
        differences.push(`${book}-${chapter}`)
      }
    }
  }
  return differences
}

export const bibleVersification = (versionId: string): VersificationId | undefined =>
  BIBLE_VERSIFICATIONS[versionId]

export const resourceVersification = (kind: string, id: string): VersificationId | undefined =>
  RESOURCE_VERSIFICATIONS[`${kind}:${id}`]

// --- Verse keys -----------------------------------------------------------------------------

/** `book-chapter-verse`, the verse key of the Resource API. */
export const formatVerseKey = ({ book, chapter, verse }: VerseRef): string =>
  `${book}-${chapter}-${verse}`

export const parseVerseKey = (key: string): VerseRef | undefined => {
  const match = /^(\d+)-(\d+)-(\d+)$/.exec(key)
  return match
    ? { book: Number(match[1]), chapter: Number(match[2]), verse: Number(match[3]) }
    : undefined
}

export const compareVerseRefs = (left: VerseRef, right: VerseRef): number =>
  left.book - right.book || left.chapter - right.chapter || left.verse - right.verse

// --- Tables ---------------------------------------------------------------------------------

interface VersificationIndex {
  /** The last verse of each chapter, by book; index 0 is chapter 1. */
  lastVerses: Map<number, number[]>
  /** The verses numbered 0 that exist, by verse key. */
  zeroVerses: Set<string>
  /**
   * Verse key in this versification → the org verses it maps to. Every verse is listed: a
   * verse no mapping names corresponds to the org verse of the same number, if there is one.
   */
  forward: Map<string, VerseRef[]>
  /** Org verse key → the verses of this versification that map to it. */
  reverse: Map<string, VerseRef[]>
}

const tables = compiledTables as unknown as VersificationTables

const toRef = ([book, chapter, verse]: VrsVerse): VerseRef => ({ book, chapter, verse })

/** An overlay chapter whose last verse is 0 does not exist (Joel 4 in a Bible with 3 chapters). */
const applyChapters = (lastVerses: Map<number, number[]>, table: VrsTable): void => {
  for (const [book, chapter, lastVerse] of table.chapters) {
    const chapters = lastVerses.get(book) ?? []
    if (lastVerse === 0) delete chapters[chapter - 1]
    else chapters[chapter - 1] = lastVerse
    while (chapters.length > 0 && chapters[chapters.length - 1] === undefined) chapters.length -= 1
    lastVerses.set(book, chapters)
  }
}

const addTo = (map: Map<string, VerseRef[]>, key: string, ref: VerseRef): void => {
  const refs = map.get(key) ?? []
  if (!refs.some(existing => compareVerseRefs(existing, ref) === 0)) {
    refs.push(ref)
    refs.sort(compareVerseRefs)
  }
  map.set(key, refs)
}

const buildIndex = (definition: VersificationDefinition): VersificationIndex => {
  const lastVerses = new Map<number, number[]>()
  // A pair whose target is null marks a verse with no equivalent among the 66 books.
  type Pair = readonly [VrsVerse, VrsVerse | null]
  const pairsOf = (table: VrsTable): Pair[] => [
    ...table.mappings.flatMap(expandVrsMapping),
    ...(table.unmapped ?? []).flatMap(([book, chapter, first, last]: readonly number[]) =>
      Array.from(
        { length: last - first + 1 },
        (_, offset) => [[book, chapter, first + offset] as VrsVerse, null] as const
      )
    ),
  ]
  applyChapters(lastVerses, tables.paratext[definition.table])
  let pairs: Pair[] = pairsOf(tables.paratext[definition.table]).map(([from, to]) => [
    definition.foldPsalmTitlesIntoVerse1 && from[2] === 0 ? ([from[0], from[1], 1] as const) : from,
    to,
  ])
  for (const overlayId of definition.overlays ?? []) {
    const overlay = tables.overlays[overlayId]
    applyChapters(lastVerses, overlay)
    const overlayPairs = pairsOf(overlay)
    const replaced = new Set(overlayPairs.map(([from]) => formatVerseKey(toRef(from))))
    pairs = [
      ...pairs.filter(([from]) => !replaced.has(formatVerseKey(toRef(from)))),
      ...overlayPairs,
    ]
  }
  // A line whose verse an overlay took out of its chapter is dropped (KJV Joel 3:6-21 in a
  // Bible whose Joel 3 ends at 5).
  pairs = pairs.filter(([[book, chapter, verse]]) => {
    const lastVerse = lastVerses.get(book)?.[chapter - 1]
    return lastVerse !== undefined && verse <= lastVerse
  })
  const index: VersificationIndex = {
    lastVerses,
    zeroVerses: new Set(),
    forward: new Map(),
    reverse: new Map(),
  }
  const link = (source: VerseRef, target: VerseRef): void => {
    addTo(index.forward, formatVerseKey(source), target)
    addTo(index.reverse, formatVerseKey(target), source)
  }
  // A verse a line names takes only the targets of its lines: one with no target, or only a
  // target org does not have (the verse 0 of a Psalm in vul.vrs), has no equivalent.
  const named = new Set(pairs.map(([from]) => formatVerseKey(toRef(from))))
  const org = definition.table === 'org' && !definition.overlays ? undefined : indexOf('org')
  for (const [from, to] of pairs) {
    const source = toRef(from)
    if (!to || (org && !existsIn(org, toRef(to)))) continue
    if (source.verse === 0) index.zeroVerses.add(formatVerseKey(source))
    link(source, toRef(to))
  }
  // As in Paratext, a verse no mapping names is the org verse of the same number, even when
  // another verse maps there too (KJV Nehemiah 7:68 and 7:69 are both LSG 7:68).
  if (org) {
    for (const [book, chapters] of lastVerses) {
      chapters.forEach((lastVerse, chapterIndex) => {
        for (let verse = 1; verse <= lastVerse; verse++) {
          const ref = { book, chapter: chapterIndex + 1, verse }
          if (!named.has(formatVerseKey(ref)) && existsIn(org, ref)) link(ref, ref)
        }
      })
    }
  }
  return index
}

const indexes = new Map<VersificationId, VersificationIndex>()

const indexOf = (id: VersificationId): VersificationIndex => {
  let index = indexes.get(id)
  if (!index) {
    index = buildIndex(DEFINITIONS[id])
    indexes.set(id, index)
  }
  return index
}

const existsIn = (index: VersificationIndex, ref: VerseRef): boolean => {
  if (![ref.book, ref.chapter, ref.verse].every(Number.isInteger)) return false
  const lastVerse = index.lastVerses.get(ref.book)?.[ref.chapter - 1]
  if (lastVerse === undefined || ref.chapter < 1) return false
  if (ref.verse === 0) return index.zeroVerses.has(formatVerseKey(ref))
  return ref.verse >= 1 && ref.verse <= lastVerse
}

/** Whether the verse exists in the numbering (a verse 0 only where a Psalm title has one). */
export const versificationHasVerse = (id: VersificationId, ref: VerseRef): boolean =>
  existsIn(indexOf(id), ref)

/** The last verse of a chapter, or undefined when the chapter does not exist. */
export const lastVerseOfChapter = (
  id: VersificationId,
  book: number,
  chapter: number
): number | undefined =>
  chapter >= 1 ? indexOf(id).lastVerses.get(book)?.[chapter - 1] : undefined

const pivotTargets = (index: VersificationIndex, ref: VerseRef): VerseRef[] =>
  index.forward.get(formatVerseKey(ref)) ?? []

const pivotSources = (index: VersificationIndex, pivotRef: VerseRef): VerseRef[] =>
  index.reverse.get(formatVerseKey(pivotRef)) ?? []

// Results are fresh objects: a caller may sort or change them without touching the tables.
const none = (): VerseCorrespondence => ({ verses: [], exact: false })

/** The org verses a verse of `id` corresponds to. */
export const toPivot = (id: VersificationId, ref: VerseRef): VerseCorrespondence => {
  const index = indexOf(id)
  if (!existsIn(index, ref)) return none()
  if (id === 'org') return { verses: [{ ...ref }], exact: true }
  const verses = pivotTargets(index, ref)
  return {
    verses: verses.map(verse => ({ ...verse })),
    exact: verses.length === 1 && pivotSources(index, verses[0]).length === 1,
  }
}

/** The verses of `id` an org verse corresponds to. */
export const fromPivot = (id: VersificationId, pivotRef: VerseRef): VerseCorrespondence => {
  if (!existsIn(indexOf('org'), pivotRef)) return none()
  if (id === 'org') return { verses: [{ ...pivotRef }], exact: true }
  const index = indexOf(id)
  const verses = pivotSources(index, pivotRef)
  return {
    verses: verses.map(verse => ({ ...verse })),
    exact: verses.length === 1 && pivotTargets(index, verses[0]).length === 1,
  }
}

/** The verses of `to` a verse of `from` corresponds to, through org. */
export const convertVerse = (
  from: VersificationId,
  to: VersificationId,
  ref: VerseRef
): VerseCorrespondence => {
  const pivot = toPivot(from, ref)
  if (from === to) return pivot.verses.length > 0 ? { verses: [{ ...ref }], exact: true } : none()
  const steps = pivot.verses.map(pivotRef => fromPivot(to, pivotRef))
  const verses: VerseRef[] = []
  for (const step of steps) {
    for (const verse of step.verses) {
      if (!verses.some(existing => compareVerseRefs(existing, verse) === 0)) verses.push(verse)
    }
  }
  verses.sort(compareVerseRefs)
  return {
    verses,
    exact: verses.length === 1 && pivot.exact && steps.every(step => step.exact),
  }
}

/** The verses of a range of one book, in order, verse 0 included where it exists. */
export const versesOfRange = (id: VersificationId, { start, end }: VerseRange): VerseRef[] => {
  if (start.book !== end.book || compareVerseRefs(start, end) > 0) return []
  const verses: VerseRef[] = []
  for (let chapter = start.chapter; chapter <= end.chapter; chapter++) {
    const lastVerse = lastVerseOfChapter(id, start.book, chapter)
    if (lastVerse === undefined) continue
    const first = chapter === start.chapter ? start.verse : 0
    const last = chapter === end.chapter ? Math.min(end.verse, lastVerse) : lastVerse
    for (let verse = first; verse <= last; verse++) {
      const ref = { book: start.book, chapter, verse }
      if (versificationHasVerse(id, ref)) verses.push(ref)
    }
  }
  return verses
}

/**
 * The range of `to` that a range of `from` covers: from its first to its last corresponding
 * verse, in canonical order. Undefined when no verse of the range has an equivalent.
 */
export const convertRange = (
  from: VersificationId,
  to: VersificationId,
  range: VerseRange
): VerseRange | undefined => {
  const verses = versesOfRange(from, range).flatMap(ref => convertVerse(from, to, ref).verses)
  if (verses.length === 0) return undefined
  verses.sort(compareVerseRefs)
  return { start: verses[0], end: verses[verses.length - 1] }
}

let psalmTitleVerses: Set<string> | undefined

/**
 * The org verses that are a Psalm title: those English Bibles number 0 (eng.vrs maps
 * `PSA 51:0` to org 51:1 and 51:2).
 */
const psalmTitles = (): Set<string> => {
  if (!psalmTitleVerses) {
    psalmTitleVerses = new Set(
      tables.paratext.eng.mappings
        .flatMap(expandVrsMapping)
        .filter(([from]: readonly [VrsVerse, VrsVerse]) => from[2] === 0)
        .map(([, to]: readonly [VrsVerse, VrsVerse]) => formatVerseKey(toRef(to)))
    )
  }
  return psalmTitleVerses
}

/** Whether an org verse is (part of) a Psalm title. */
export const isPsalmTitleVerse = (pivotRef: VerseRef): boolean =>
  psalmTitles().has(formatVerseKey(pivotRef))

/**
 * The org range that identifies a passage read in `id`, for keys shared by every Bible of a
 * language, such as the verse sheet's cache. A Psalm title is left out, whatever the numbering
 * it is read in, so that LSG Psalm 51:1-6 and KJF Psalm 51:1-4 (whose verse 1 holds the title)
 * name the same passage, org 51:3-6. A passage that is only a title keeps it. Undefined when no
 * verse of the range has an equivalent.
 */
export const passageKeyRange = (id: VersificationId, range: VerseRange): VerseRange | undefined => {
  const verses = versesOfRange(id, range).flatMap(ref => toPivot(id, ref).verses)
  const withoutTitles = verses.filter(verse => !isPsalmTitleVerse(verse))
  const kept = withoutTitles.length > 0 ? withoutTitles : verses
  if (kept.length === 0) return undefined
  kept.sort(compareVerseRefs)
  return { start: kept[0], end: kept[kept.length - 1] }
}

/** A passage of one chapter: verses `startVerse` to `endVerse`. */
export interface ChapterPassage {
  book: number
  chapter: number
  startVerse: number
  endVerse: number
}

/**
 * A passage read in `from` as it opens in a Bible numbered `to`: from its first to its last
 * corresponding verse, a Psalm title left out unless the passage is only a title (KJV Psalm
 * 51:1-4 opens LSG 51:3-6). When the passage spreads over two chapters there (KJV Daniel 4:1-37 is
 * org 3:31-4:34), the chapter that holds most of it is kept, the first on a tie. The passage
 * unchanged when both numberings are the same; undefined when no verse has an equivalent.
 */
export const passageInVersification = (
  from: VersificationId,
  to: VersificationId,
  passage: ChapterPassage
): ChapterPassage | undefined => {
  if (from === to) return passage
  const { book, chapter } = passage
  const range = {
    start: { book, chapter, verse: passage.startVerse },
    end: { book, chapter, verse: Math.max(passage.startVerse, passage.endVerse) },
  }
  const found: VerseRef[] = []
  for (const ref of versesOfRange(from, range)) {
    for (const verse of convertVerse(from, to, ref).verses) {
      if (!found.some(existing => compareVerseRefs(existing, verse) === 0)) found.push(verse)
    }
  }
  const isTitle = (ref: VerseRef) => {
    const pivot = toPivot(to, ref).verses
    return pivot.length > 0 && pivot.every(isPsalmTitleVerse)
  }
  const withoutTitles = found.filter(verse => !isTitle(verse))
  const kept = (withoutTitles.length > 0 ? withoutTitles : found).sort(compareVerseRefs)
  if (kept.length === 0) return undefined
  const byChapter = new Map<string, VerseRef[]>()
  for (const verse of kept) {
    const key = `${verse.book}-${verse.chapter}`
    byChapter.set(key, [...(byChapter.get(key) ?? []), verse])
  }
  const widest = [...byChapter.values()].reduce((best, verses) =>
    verses.length > best.length ? verses : best
  )
  return {
    book: widest[0].book,
    chapter: widest[0].chapter,
    startVerse: widest[0].verse,
    endVerse: widest[widest.length - 1].verse,
  }
}

// --- Verse keys between a Bible and a resource ---------------------------------------------

/**
 * The keys a verse key read in `from` has in `to`, in canonical order. When either numbering is
 * unknown (undefined), or the table does not know the verse, the key is returned unchanged:
 * that is how every reader worked before conversion. An empty list means the verse has no
 * equivalent in `to`.
 */
export const convertVerseKey = (
  key: string,
  from: VersificationId | undefined,
  to: VersificationId | undefined
): string[] => {
  const ref = parseVerseKey(key)
  if (!ref || !from || !to || from === to || !versificationHasVerse(from, ref)) return [key]
  return convertVerse(from, to, ref).verses.map(formatVerseKey)
}

/**
 * The one verse of `to` that stands for a verse key of `from`, to show or open it: the first
 * corresponding verse, a Psalm title left out when the verse holds more than its title. Same
 * fallbacks as `convertVerseKey`; undefined when the verse has no equivalent.
 */
export const convertVerseKeyToOne = (
  key: string,
  from: VersificationId | undefined,
  to: VersificationId | undefined
): string | undefined => {
  const ref = parseVerseKey(key)
  if (!ref || !from || !to || from === to || !versificationHasVerse(from, ref)) return key
  const pivot = toPivot(from, ref).verses
  const content = pivot.filter(verse => !isPsalmTitleVerse(verse))
  const verses = (content.length > 0 ? content : pivot)
    .flatMap(verse => fromPivot(to, verse).verses)
    .sort(compareVerseRefs)
  return verses.length > 0 ? formatVerseKey(verses[0]) : undefined
}

/** The keys a verse read in a Bible has in a verse-keyed resource (`kind:id`, see above). */
export const bibleVerseKeyInResource = (
  key: string,
  versionId: string,
  resource: string
): string[] =>
  convertVerseKey(key, bibleVersification(versionId), RESOURCE_VERSIFICATIONS[resource])

/** The verse of a Bible that stands for a verse key a resource returned. */
export const resourceVerseKeyInBible = (
  key: string,
  resource: string,
  versionId: string
): string | undefined =>
  convertVerseKeyToOne(key, RESOURCE_VERSIFICATIONS[resource], bibleVersification(versionId))

/** The verse of another Bible that stands for a verse key of a Bible. */
export const bibleVerseKeyInBible = (
  key: string,
  fromVersionId: string,
  toVersionId: string
): string | undefined =>
  convertVerseKeyToOne(key, bibleVersification(fromVersionId), bibleVersification(toVersionId))
