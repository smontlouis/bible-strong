import {
  bibleVersification,
  convertVerse,
  type VersificationId,
} from '@bible-strong/resource-domain/versification'
import i18n from '~i18n'
import verseToReference from '~helpers/verseToReference'
import { getBibleContextDisplayMode, isBookIntroduction } from './bibleTabRecipes'
import { findTabTable, getTableTabIds, updateTabTable, type TabTable } from './tabTables'
import type { BibleTab, StrongTab, TabGroup, TabItem, VersionCode } from './tabs'

/**
 * Tabs side by side follow the Bible text the reader last worked in, the one that leads: a
 * commentary shows its verse, the same chapter in another version stays level with it, a Strong
 * tab shows the word pressed. A Tab whose chain is cut (`TabTable.off`) stays where it is
 * (ADR-0137).
 */
export type ReadingPlace = {
  book: number
  chapter: number
  verse: number
  version: VersionCode
}

/** A Bible text can lead. The introduction of a book holds no verse to follow. */
export const isBibleText = (tab: TabItem | undefined): tab is BibleTab =>
  tab?.type === 'bible' && !isBookIntroduction(tab.data)

/** A few verses, or the passage of a reading plan, stay what they are. */
const canChangeChapter = (tab: BibleTab) =>
  getBibleContextDisplayMode(tab.data) === 'fullChapter' && !tab.data.planPassage

export const followsVerses = (tab: TabItem) =>
  tab.type === 'commentary' || tab.type === 'commentary-resource' || tab.type === 'compare'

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
  return a.type === b.type && (followsVerses(a) || a.type === 'strong')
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

/** Whether a Tab has a text to follow, and follows it. Undefined: it shows no chain. */
export const getTabChain = (group: TabGroup, tabId: string): 'on' | 'off' | undefined => {
  const table = findTabTable(group, tabId)
  const tab = getTab(group, tabId)
  if (!table || !tab) return undefined
  const texts = getTableTabs(group, table).filter(other => other.id !== tabId && isBibleText(other))
  const hasMate =
    tab.type === 'bible'
      ? isBibleText(tab) &&
        canChangeChapter(tab) &&
        texts.some(text => isSamePassage(getPassage(text), getPassage(tab)))
      : (followsVerses(tab) || tab.type === 'strong') && texts.length > 0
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

const showPlace = (tab: TabItem, place: ReadingPlace): TabItem => {
  const verseKey = `${place.book}-${place.chapter}-${place.verse}`
  switch (tab.type) {
    case 'commentary':
      return tab.data.verse === verseKey && tab.data.version === place.version
        ? tab
        : {
            ...tab,
            // Named here too: the Tab may be waiting its turn, not on screen.
            title: verseToReference(verseKey),
            data: { ...tab.data, verse: verseKey, version: place.version },
          }
    case 'compare': {
      const shown = Object.keys(tab.data.selectedVerses ?? {})
      return shown.length === 1 && shown[0] === verseKey && tab.data.sourceVersion === place.version
        ? tab
        : {
            ...tab,
            title: `${i18n.t('Comparer')} ${verseToReference(verseKey)}`,
            data: {
              ...tab.data,
              selectedVerses: { [verseKey]: true },
              sourceVersion: place.version,
            },
          }
    }
    case 'commentary-resource':
      // The section of the verse is known once the chapter is read (TabFollowing.web.tsx).
      return isSamePassage(tab.data, place)
        ? tab
        : {
            ...tab,
            data: { projectionId: tab.data.projectionId, book: place.book, chapter: place.chapter },
          }
    default:
      return tab
  }
}

/** The commentaries and comparisons of a table show the place read in the text that leads. */
export const followPlace = (group: TabGroup, tableId: string, place: ReadingPlace): TabGroup => {
  const table = group.tables?.find(candidate => candidate.id === tableId)
  if (!table) return group
  const tabIds = getTableTabIds(table)
  return updateTabs(group, tab =>
    tabIds.includes(tab.id) && !isOff(table, tab.id) ? showPlace(tab, place) : tab
  )
}

/**
 * What follows from a change of the Tabs of a table: the Bibles linked to the one that leads change
 * chapter with it. One that was already there keeps its place, its chain cut. A copy displayed
 * otherwise becomes worth following, and the other way round.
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
 * or a commentary open on another passage, comes with its chain cut. `isKept`: it was set aside to
 * stay as it is.
 */
export const linkPlacedTab = (
  group: TabGroup,
  tabId: string,
  leadTabId: string | undefined,
  { place, isKept = false }: { place?: ReadingPlace; isKept?: boolean } = {}
): TabGroup => {
  const table = findTabTable(group, tabId)
  const tab = getTab(group, tabId)
  if (!table || !tab) return group
  const others = getTableTabs(group, table).filter(other => other.id !== tabId)
  const lead = getLeadTab(group, table, leadTabId)
  const passage = getPassage(tab)
  let next = table

  if (tab.type === 'bible') {
    next = setOff(next, tabId, isKept || others.some(other => isCopy(other, tab)))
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
  if (!followsVerses(tab) && tab.type !== 'strong') return group
  const isElsewhere = followsVerses(tab) && !!lead && !isSamePassage(passage, getPassage(lead))
  next = setOff(next, tabId, isKept || isElsewhere || others.some(other => isCopy(other, tab)))
  return updateTable(group, table, next)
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
