import { bibleVersesInResource, commentaryResourceKey } from '~features/resources/resourceNumbering'
import { parseCommentaryProjectionId } from '~features/commentaries/commentarySelection'
import {
  bibleVersification,
  convertVerse,
  type VersificationId,
} from '@bible-strong/resource-domain/versification'
import i18n from '~i18n'
import verseToReference from '~helpers/verseToReference'
import { getBibleContextDisplayMode, isBookIntroduction } from './bibleTabRecipes'
import { findTabTable, getTableTabIds, updateTabTable, type TabTable } from './tabTables'
import type {
  BibleTab,
  CommentaryTab,
  SelectedVerses,
  StrongTab,
  TabGroup,
  TabItem,
  VersionCode,
} from './tabs'

/**
 * Tabs side by side follow the Bible text the reader last worked in, the one that leads: a
 * commentary shows what bears on the verses selected in it, or its whole chapter when none is, the
 * same chapter in another version stays level with it, a Strong tab shows the word pressed, the lists
 * of notes and studies keep to those about it. A Tab whose chain is cut (`TabTable.off`) stays where it is (ADR-0137).
 */
export type ReadingPlace = {
  book: number
  chapter: number
  verse: number
  version: VersionCode
  /** The verses selected, in the numbering of `version`. Absent: the reader is in the chapter. */
  selection?: SelectedVerses
}

/** A Bible text can lead. The introduction of a book holds no verse to follow. */
export const isBibleText = (tab: TabItem | undefined): tab is BibleTab =>
  tab?.type === 'bible' && !isBookIntroduction(tab.data)

/** A few verses, or the passage of a reading plan, stay what they are. */
const canChangeChapter = (tab: BibleTab) =>
  getBibleContextDisplayMode(tab.data) === 'fullChapter' && !tab.data.planPassage

export const followsVerses = (tab: TabItem) =>
  tab.type === 'commentary' || tab.type === 'commentary-resource' || tab.type === 'compare'

/** The reader's own notes and studies, listed: those of the passage read, or all of them. */
const isOwnList = (tab: TabItem) =>
  (tab.type === 'notes' && !tab.data.noteId) || (tab.type === 'study' && !tab.data.studyId)

const followsText = (tab: TabItem) => followsVerses(tab) || tab.type === 'strong' || isOwnList(tab)

type Passage = Pick<ReadingPlace, 'book' | 'chapter'>

const getPassage = (tab: TabItem): Passage | undefined => {
  if (tab.type === 'bible') {
    return { book: tab.data.selectedBook.Numero, chapter: tab.data.selectedChapter }
  }
  if (tab.type === 'commentary-resource') return tab.data
  const verseKey =
    tab.type === 'commentary'
      ? tab.data.verse
      : tab.type === 'compare'
        ? Object.keys(tab.data.selectedVerses ?? {})[0]
        : undefined
  const [book, chapter] = verseKey?.split('-').map(Number) ?? []
  return book && chapter ? { book, chapter } : undefined
}

const isSamePassage = (a: Passage | undefined, b: Passage | undefined) =>
  !!a && !!b && a.book === b.book && a.chapter === b.chapter

const isSameDisplay = ({ data: a }: BibleTab, { data: b }: BibleTab) =>
  a.selectedVersion === b.selectedVersion &&
  (a.strongMode ?? 'hidden') === (b.strongMode ?? 'hidden') &&
  (a.interlinearMode ?? 'hidden') === (b.interlinearMode ?? 'hidden') &&
  a.parallelVersions.join() === b.parallelVersions.join()

/** Following each other, the two would show the same thing twice: a copy keeps another place. */
const isCopy = (a: TabItem, b: TabItem) => {
  if (a.type === 'bible' && b.type === 'bible') {
    return isSamePassage(getPassage(a), getPassage(b)) && isSameDisplay(a, b)
  }
  if (a.type === 'commentary-resource' && b.type === 'commentary-resource') {
    return a.data.projectionId === b.data.projectionId
  }
  return a.type === b.type && followsText(a) && followsText(b)
}

const getTab = (group: TabGroup, tabId: string | undefined) =>
  group.tabs.find(tab => tab.id === tabId)

const getTableTabs = (group: TabGroup, table: TabTable) =>
  getTableTabIds(table).flatMap(id => getTab(group, id) ?? [])

const isOff = (table: TabTable, tabId: string) => table.off?.includes(tabId) ?? false

const setOff = (table: TabTable, tabId: string, off: boolean): TabTable =>
  isOff(table, tabId) === off
    ? table
    : {
        ...table,
        // An empty list, never a missing one: see `pruneTabTables`.
        off: off ? [...(table.off ?? []), tabId] : table.off!.filter(id => id !== tabId),
      }

const updateTable = (group: TabGroup, table: TabTable, next: TabTable) =>
  next === table ? group : updateTabTable(group, table.id, () => next)

const updateTabs = (group: TabGroup, update: (tab: TabItem) => TabItem): TabGroup => {
  const tabs = group.tabs.map(update)
  return tabs.some((tab, i) => tab !== group.tabs[i]) ? { ...group, tabs } : group
}

/** The Bible text that leads a table: the one last worked in, else its first one. */
export const getLeadTab = (
  group: TabGroup,
  table: TabTable,
  leadTabId: string | undefined
): BibleTab | undefined => {
  const texts = getTableTabs(group, table).filter(isBibleText)
  return texts.find(tab => tab.id === leadTabId) ?? texts[0]
}

/**
 * Whether a Tab has a text to follow, and follows it. Undefined: it shows no chain. `tab`: what it
 * is judged on, when not what it shows now.
 */
export const getTabChain = (
  group: TabGroup,
  tabId: string,
  tab = getTab(group, tabId)
): 'on' | 'off' | undefined => {
  const table = findTabTable(group, tabId)
  if (!table || !tab) return undefined
  const texts = getTableTabs(group, table).filter(other => other.id !== tabId && isBibleText(other))
  const hasMate =
    tab.type === 'bible'
      ? isBibleText(tab) &&
        canChangeChapter(tab) &&
        texts.some(text => isSamePassage(getPassage(text), getPassage(tab)))
      : followsText(tab) && texts.length > 0
  return hasMate ? (isOff(table, tabId) ? 'off' : 'on') : undefined
}

/** Whether a Bible stays level with the one that leads: the same chapter, displayed otherwise. */
export const isLinkedBible = (group: TabGroup, tabId: string, leadTabId: string) => {
  const table = findTabTable(group, leadTabId)
  const lead = getTab(group, leadTabId)
  const tab = getTab(group, tabId)
  return (
    !!table &&
    tabId !== leadTabId &&
    getTableTabIds(table).includes(tabId) &&
    isBibleText(lead) &&
    isBibleText(tab) &&
    canChangeChapter(tab) &&
    !isOff(table, tabId) &&
    !isOff(table, leadTabId) &&
    isSamePassage(getPassage(lead), getPassage(tab))
  )
}

/** A place named in the numbering of another version: LSG Psalm 51:3 is KJV Psalm 51:1. */
export const convertPlace = (place: ReadingPlace, version: VersionCode): ReadingPlace => {
  const from = bibleVersification(place.version) as VersificationId | undefined
  const to = bibleVersification(version) as VersificationId | undefined
  if (!from || !to || from === to) return { ...place, version }
  const [verse] = convertVerse(from, to, place).verses
  return verse && verse.book === place.book
    ? { book: verse.book, chapter: verse.chapter, verse: Math.max(1, verse.verse), version }
    : { ...place, version }
}

export const hasSelectedVerses = (tab: BibleTab) => Object.keys(tab.data.selectedVerses).length > 0

/**
 * The text whose selection counts for a text and those linked to it: its own, else the one still
 * shown selected in a text linked to it.
 */
export const findSelectingText = (group: TabGroup, leadTabId: string): BibleTab | undefined => {
  const texts = group.tabs.filter(isBibleText)
  return [
    ...texts.filter(({ id }) => id === leadTabId),
    ...texts.filter(({ id }) => isLinkedBible(group, id, leadTabId)),
  ].find(hasSelectedVerses)
}

/** Verses that follow each other, in a text that shows them beside the one they are selected in. */
export type VerseRun = { tabId: string; start: number; end: number }

/**
 * Where the verses selected in a text stand in those linked to it, in the numbering of each. The
 * text they are selected in already shows them selected.
 */
export const getLinkedSelection = (group: TabGroup, leadTabId: string): VerseRun[] => {
  const source = findSelectingText(group, leadTabId)
  if (!source) return []
  const { selectedVerses, selectedVersesVersion, selectedVersion } = source.data
  const from = bibleVersification(selectedVersesVersion ?? selectedVersion) as
    | VersificationId
    | undefined
  const selection = Object.keys(selectedVerses).map(key => {
    const [book, chapter, verse] = key.split('-').map(Number)
    return { book, chapter, verse }
  })
  return group.tabs.flatMap(tab => {
    if (!isBibleText(tab) || tab.id === source.id) return []
    if (tab.id !== leadTabId && !isLinkedBible(group, tab.id, leadTabId)) return []
    const to = bibleVersification(tab.data.selectedVersion) as VersificationId | undefined
    const passage = getPassage(tab)
    const verses = selection
      .flatMap(verse => (from && to && from !== to ? convertVerse(from, to, verse).verses : verse))
      .filter(verse => isSamePassage(verse, passage))
      .map(({ verse }) => verse)
      .sort((a, b) => a - b)
    const runs: VerseRun[] = []
    for (const verse of verses) {
      const last = runs[runs.length - 1]
      if (last && verse <= last.end + 1) last.end = verse
      else runs.push({ tabId: tab.id, start: verse, end: verse })
    }
    return runs
  })
}

const moveBible = (tab: BibleTab, lead: BibleTab, verse: number): BibleTab => {
  const place = convertPlace(
    {
      book: lead.data.selectedBook.Numero,
      chapter: lead.data.selectedChapter,
      verse,
      version: lead.data.selectedVersion,
    },
    tab.data.selectedVersion
  )
  const position = {
    selectedBook: lead.data.selectedBook,
    // The same chapter number even where two versions divide the chapters otherwise: only then do
    // the two go on together.
    selectedChapter: lead.data.selectedChapter,
    selectedVerse: place.chapter === lead.data.selectedChapter ? place.verse : 1,
  }
  const { bookIntro: _, ...data } = tab.data
  return {
    ...tab,
    data: { ...data, ...position, temp: position, selectedVerses: {} },
  }
}

const orderVerseKeys = (keys: string[]) =>
  keys.sort((a, b) => {
    const [, chapterA, verseA] = a.split('-').map(Number)
    const [, chapterB, verseB] = b.split('-').map(Number)
    return chapterA - chapterB || verseA - verseB
  })

/** The commentaries of verses, or of a whole chapter when none is given. */
export const createCommentaryData = (
  { book, chapter, version }: Pick<ReadingPlace, 'book' | 'chapter' | 'version'>,
  verseKeys: string[] = []
): CommentaryTab['data'] => {
  const [first = `${book}-${chapter}-1`, ...others] = orderVerseKeys([...verseKeys])
  if (!verseKeys.length) return { verse: first, verses: [], version }
  return others.length
    ? { verse: first, verses: [first, ...others], version }
    : { verse: first, version }
}

/** A Tab gone to the place read in the text: its verses selected, else its chapter. */
export const showPlace = (tab: TabItem, place: ReadingPlace): TabItem => {
  const { book, chapter, version } = place
  const verseKeys = Object.keys(place.selection ?? {})
  switch (tab.type) {
    case 'commentary':
      return {
        ...tab,
        // Named here too: the Tab may be waiting its turn, not on screen.
        title: verseKeys.length
          ? verseToReference(verseKeys)
          : verseToReference({ bookNum: book, chapterNum: chapter }),
        data: createCommentaryData(place, verseKeys),
      }
    case 'compare':
      // A comparison is one of verses: without any selected, it keeps those it shows.
      return verseKeys.length
        ? {
            ...tab,
            title: `${i18n.t('Comparer')} ${verseToReference(verseKeys)}`,
            data: { ...tab.data, selectedVerses: place.selection!, sourceVersion: version },
          }
        : tab
    case 'commentary-resource': {
      const { projectionId } = tab.data
      const resourceId = parseCommentaryProjectionId(projectionId)?.resourceId
      // The commentary may number these verses otherwise: LSG Malachi 3:23 is its Malachi 4:5.
      const own = bibleVersesInResource(verseKeys, version, commentaryResourceKey(resourceId ?? ''))
      return {
        ...tab,
        data: {
          projectionId,
          book,
          chapter: own?.chapter ?? chapter,
          ...(verseKeys.length && { verseKeys: orderVerseKeys(verseKeys), version }),
        },
      }
    }
    default:
      return tab
  }
}

const hasSelection = (place: ReadingPlace) => Object.keys(place.selection ?? {}).length > 0

/**
 * The commentaries and comparisons of a table go with the reader from one place to another. In a
 * chapter without a selection they are free: the reader goes through them at will. `isAlone`: Tabs
 * are read one at a time, and leaving the text for one of them deselects its verses. It keeps those
 * the reader comes from.
 */
export const followPlace = (
  group: TabGroup,
  tableId: string,
  place: ReadingPlace,
  former: ReadingPlace,
  isAlone = false
): TabGroup => {
  const table = group.tables?.find(candidate => candidate.id === tableId)
  const isSameRead =
    isSamePassage(place, former) &&
    place.version === former.version &&
    place.selection === former.selection
  if (!table || isSameRead) return group
  const tabIds = getTableTabIds(table)
  const isFree = !hasSelection(place) && (isAlone || !hasSelection(former))
  return updateTabs(group, tab => {
    if (!tabIds.includes(tab.id) || isOff(table, tab.id)) return tab
    return isFree && isSamePassage(getPassage(tab), place) ? tab : showPlace(tab, place)
  })
}

/**
 * What follows from a change of the Tabs of a table: the Bibles linked to the one that leads change
 * chapter with it. One that was already there keeps its place, its chain cut. A copy displayed
 * otherwise becomes worth following, and the other way round. Verses selected in a text replace
 * those selected in the texts linked to it.
 */
export const followChanges = (
  before: TabGroup,
  after: TabGroup,
  tableId: string,
  leadTabId: string | undefined
): TabGroup => {
  const table = after.tables?.find(candidate => candidate.id === tableId)
  if (!table || before.id !== after.id) return after
  let group = after
  let next = table

  const lead = getTab(after, leadTabId)
  const formerLead = getTab(before, leadTabId)
  if (
    isBibleText(lead) &&
    isBibleText(formerLead) &&
    !isSamePassage(getPassage(lead), getPassage(formerLead))
  ) {
    const linkedIds = getTableTabIds(table).filter(id => isLinkedBible(before, id, formerLead.id))
    for (const tab of getTableTabs(after, table)) {
      if (tab.id === lead.id || linkedIds.includes(tab.id) || !isBibleText(tab)) continue
      if (isSamePassage(getPassage(tab), getPassage(lead))) next = setOff(next, tab.id, true)
    }
    group = updateTabs(group, tab =>
      linkedIds.includes(tab.id) ? moveBible(tab as BibleTab, lead, lead.data.selectedVerse) : tab
    )
  }

  // Texts linked to each other have one selection: verses selected in one replace the others'.
  const selecting = getTableTabs(after, table).find(tab => {
    const former = getTab(before, tab.id)
    return (
      isBibleText(tab) &&
      former?.type === 'bible' &&
      hasSelectedVerses(tab) &&
      tab.data.selectedVerses !== former.data.selectedVerses
    )
  })
  if (selecting) {
    group = updateTabs(group, tab =>
      tab.id !== selecting.id &&
      isBibleText(tab) &&
      hasSelectedVerses(tab) &&
      isLinkedBible(after, tab.id, selecting.id)
        ? { ...tab, data: { ...tab.data, selectedVerses: {} } }
        : tab
    )
  }

  const isCopyIn = (state: TabGroup, tab: BibleTab) =>
    getTableTabs(state, table).some(other => other.id !== tab.id && isCopy(other, tab))
  for (const tab of getTableTabs(group, table)) {
    const former = getTab(before, tab.id)
    if (!isBibleText(tab) || former?.type !== 'bible' || isSameDisplay(tab, former)) continue
    const wasCopy = isCopyIn(before, former)
    const isNowCopy = isCopyIn(group, tab)
    if (wasCopy !== isNowCopy) next = setOff(next, tab.id, isNowCopy)
  }
  return updateTable(group, table, next)
}

/**
 * The chain of a Tab just laid in a table. Laying it there does not change what it shows: a copy,
 * or a commentary open on another passage, comes with its chain cut.
 */
export const linkPlacedTab = (
  group: TabGroup,
  tabId: string,
  leadTabId: string | undefined,
  place?: ReadingPlace
): TabGroup => {
  const table = findTabTable(group, tabId)
  const tab = getTab(group, tabId)
  if (!table || !tab) return group
  const others = getTableTabs(group, table).filter(other => other.id !== tabId)
  const lead = getLeadTab(group, table, leadTabId)
  const passage = getPassage(tab)
  let next = table

  if (tab.type === 'bible') {
    next = setOff(
      next,
      tabId,
      others.some(other => isCopy(other, tab))
    )
    // The first text of the table: what was laid there before keeps the passage it shows.
    if (!others.some(isBibleText)) {
      for (const other of others) {
        if (followsVerses(other)) {
          next = setOff(next, other.id, !isSamePassage(getPassage(other), passage))
        }
      }
    }
    const linked = updateTable(group, table, next)
    return lead && place && isLinkedBible(linked, tabId, lead.id)
      ? updateTabs(linked, item =>
          item.id === tabId ? moveBible(item as BibleTab, lead, place.verse) : item
        )
      : linked
  }
  if (!followsText(tab)) return group
  const isElsewhere = followsVerses(tab) && !!lead && !isSamePassage(passage, getPassage(lead))
  // One that already stays where it is leaves the place free to follow
  const isFollowed = others.some(other => isCopy(other, tab) && !isOff(table, other.id))
  next = setOff(next, tabId, isElsewhere || isFollowed)
  return updateTable(group, table, next)
}

/** The texts linked to one, out of sight behind it, wait at the verse the reader is at in it. */
export const bringLinkedTexts = (group: TabGroup, leadTabId: string, verse: number): TabGroup => {
  const lead = getTab(group, leadTabId)
  if (!isBibleText(lead)) return group
  return updateTabs(group, tab => {
    if (!isBibleText(tab) || !isLinkedBible(group, tab.id, leadTabId)) return tab
    const moved = moveBible(tab, lead, verse)
    return moved.data.selectedVerse === tab.data.selectedVerse ? tab : moved
  })
}

/** Cuts or restores the chain of a Tab. Restored, it joins the text that leads. */
export const toggleTabChain = (
  group: TabGroup,
  tabId: string,
  leadTabId: string | undefined,
  place?: ReadingPlace
): TabGroup => {
  const table = findTabTable(group, tabId)
  if (!table) return group
  const willFollow = isOff(table, tabId)
  let next = setOff(table, tabId, !willFollow)
  const lead = getLeadTab(group, table, leadTabId)
  const tab = getTab(group, tabId)
  if (!willFollow || !lead || !tab) return updateTable(group, table, next)
  // Two Strong tabs that follow would show the same word: the one just linked takes the place.
  if (!isBibleText(tab)) {
    for (const other of getTableTabs(group, table)) {
      if (other.id !== tabId && isCopy(other, tab)) next = setOff(next, other.id, true)
    }
  }
  // A Bible is linked to the text that leads both ways: one chain is enough to link the two.
  if (isBibleText(tab) && tab.id !== lead.id) next = setOff(next, lead.id, false)
  if (isBibleText(tab) && tab.id === lead.id) {
    for (const other of getTableTabs(group, table)) {
      if (isBibleText(other) && isSamePassage(getPassage(other), getPassage(tab))) {
        next = setOff(next, other.id, false)
      }
    }
  }
  const linked = updateTable(group, table, next)
  if (!place) return linked
  return updateTabs(linked, item => {
    if (item.id !== tabId || tabId === lead.id) return item
    return isBibleText(item) && isLinkedBible(linked, tabId, lead.id)
      ? moveBible(item, lead, place.verse)
      : showPlace(item, place)
  })
}

/** The Strong tabs that follow show the word pressed. Null when none does. */
export const followWord = (
  group: TabGroup,
  tableId: string,
  word: StrongTab['data']
): { group: TabGroup; tabIds: string[] } | null => {
  const table = group.tables?.find(candidate => candidate.id === tableId)
  if (!table) return null
  const tabIds = getTableTabs(group, table)
    .filter(tab => tab.type === 'strong' && !isOff(table, tab.id))
    .map(tab => tab.id)
  if (!tabIds.length) return null
  return {
    tabIds,
    group: updateTabs(group, tab =>
      tab.type === 'strong' && tabIds.includes(tab.id) ? { ...tab, data: word } : tab
    ),
  }
}
