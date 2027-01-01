import i18n from '~i18n'
import { createCommentaryData, type ReadingPlace } from './tabFollowing'
import type { CommentaryTab, TabItem } from './tabs'

/** The Tabs that open on a list: chosen in it, an entry takes its place in the same Tab. */
const LISTS = {
  strong: 'Lexique',
  dictionary: 'Dictionnaire',
  nave: 'Thèmes Nave',
  study: 'Études',
  notes: 'Notes',
  commentary: 'Commentaires',
} satisfies Partial<Record<TabItem['type'], string>>
export type TabListType = keyof typeof LISTS

export const getTabListTitle = (list: TabListType) => i18n.t(LISTS[list])

/** The list whose entry a Tab shows. Undefined for the list itself, and where there is none. */
export const getTabList = (tab: TabItem): TabListType | undefined => {
  switch (tab.type) {
    case 'strong':
      return tab.data.reference || tab.data.strongReference ? 'strong' : undefined
    case 'dictionary':
      return tab.data.word ? 'dictionary' : undefined
    case 'nave':
      return tab.data.name_lower ? 'nave' : undefined
    case 'study':
      return tab.data.studyId ? 'study' : undefined
    case 'notes':
      return tab.data.noteId ? 'notes' : undefined
    case 'commentary-resource':
      return 'commentary'
    default:
      return undefined
  }
}

export const isListTab = (tab: TabItem) => tab.type in LISTS && !getTabList(tab)

/** The verses a list of commentaries bears on. None: the whole chapter. */
const getCommentedVerses = ({ verse, verses }: CommentaryTab['data']) => verses ?? [verse]

/**
 * The Tab of a list, once an entry of it is chosen: the same Tab, in the same place. Undefined when
 * `entry` is not one of its list (a verse named in a commentary). `isOnVerses`: the entry is what a
 * commentary says of the verses listed, not of the chapter.
 */
export const chooseInList = (
  list: TabItem,
  entry: TabItem,
  isOnVerses = false
): TabItem | undefined => {
  if (!isListTab(list) || getTabList(entry) !== list.type) return undefined
  const { type, title } = entry
  if (list.type !== 'commentary' || entry.type !== 'commentary-resource') {
    return { ...list, type, title, data: entry.data } as TabItem
  }
  const verseKeys = isOnVerses ? getCommentedVerses(list.data) : []
  const { version } = list.data
  return {
    ...list,
    type,
    title,
    data: { ...entry.data, ...(verseKeys.length && { verseKeys, version }) },
  } as TabItem
}

/**
 * A Tab back on its list. The commentaries are those of the text the Tab follows (`place`), else of
 * the passage it was on.
 */
export const showList = (tab: TabItem, place?: ReadingPlace): TabItem => {
  const list = getTabList(tab)
  if (!list) return tab
  const title = getTabListTitle(list)
  if (tab.type !== 'commentary-resource') return { ...tab, title, data: {} } as TabItem
  const { book, chapter, version, verseKeys } = tab.data
  return {
    ...tab,
    type: 'commentary',
    title,
    data:
      place?.book === book && place.chapter === chapter
        ? createCommentaryData(place, Object.keys(place.selection ?? {}))
        : createCommentaryData({ book, chapter, version } as ReadingPlace, verseKeys),
  } as TabItem
}
