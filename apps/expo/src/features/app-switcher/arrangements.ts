import generateUUID from '~helpers/generateUUID'
import i18n from '~i18n'
import { createCommentaryData } from '~state/tabFollowing'
import { layTabsSideBySide } from '~state/tabTables'
import {
  getDefaultBibleTab,
  getDefaultData,
  type BibleTab,
  type TabGroup,
  type TabItem,
} from '~state/tabs'

/** Tabs that go together, ready to open side by side from a new Tab. */
export const ARRANGEMENTS = ['wordByWord', 'commentate', 'sermon'] as const
export type Arrangement = (typeof ARRANGEMENTS)[number]

export const ARRANGEMENT_TABS: Record<Arrangement, TabItem['type'][]> = {
  wordByWord: ['bible', 'bible', 'strong'],
  commentate: ['bible', 'commentary'],
  sermon: ['bible', 'commentary', 'study'],
}

const TITLES: Partial<Record<TabItem['type'], string>> = {
  strong: 'Lexique',
  commentary: 'Commentaires',
  study: 'Études',
}

const createTab = (type: TabItem['type']) =>
  ({
    id: `${type}-${generateUUID()}`,
    title: i18n.t(TITLES[type] ?? `tabs.${type}`),
    isRemovable: true,
    type,
    ...getDefaultData(type),
  }) as TabItem

/** The Hebrew and Greek text, word by word: the versions of a reader have no interlinear. */
const ORIGINAL_VERSION = 'BHG'

/** The Tabs of an arrangement, on the passage of `read`, the text last opened. */
export const createArrangement = (arrangement: Arrangement, read?: BibleTab): TabItem[] => {
  const bible = (): BibleTab => {
    // Beside the original text goes one the reader can read.
    const version = read?.data.selectedVersion
    const tab = getDefaultBibleTab(
      arrangement === 'wordByWord' && version === ORIGINAL_VERSION ? undefined : version
    )
    if (!read) return tab
    const { selectedBook, selectedChapter, selectedVerse } = read.data
    const position = { selectedBook, selectedChapter, selectedVerse }
    return { ...tab, title: read.title, data: { ...tab.data, ...position, temp: position } }
  }
  const text = bible()
  if (arrangement === 'wordByWord') {
    const original = bible()
    original.data.selectedVersion = ORIGINAL_VERSION
    original.data.interlinearMode = 'interlinear'
    const strong = createTab('strong')
    return [text, original, strong]
  }
  const { selectedBook, selectedChapter, selectedVersion } = text.data
  const commentary = {
    ...createTab('commentary'),
    data: createCommentaryData({
      book: selectedBook.Numero,
      chapter: selectedChapter,
      version: selectedVersion,
    }),
  } as TabItem
  return arrangement === 'sermon' ? [text, commentary, createTab('study')] : [text, commentary]
}

/** Opens Tabs side by side at the end of a group. The first one leads. */
export const addArrangement = (group: TabGroup, tabs: TabItem[]): TabGroup =>
  layTabsSideBySide(
    { ...group, tabs: [...group.tabs, ...tabs], activeTabIndex: group.tabs.length },
    tabs.map(tab => tab.id)
  )

/** The Bible text last worked in, which a new arrangement opens on. */
export const getLastReadText = (tabs: TabItem[], recentTabIds: string[]) => {
  const texts = tabs.filter((tab): tab is BibleTab => tab.type === 'bible')
  return recentTabIds.flatMap(id => texts.find(tab => tab.id === id) ?? []).concat(texts)[0]
}

/** Opens Tabs side by side in the place of a new Tab. The first one leads. */
export const openArrangement = (group: TabGroup, newTabId: string, tabs: TabItem[]): TabGroup => {
  const at = group.tabs.findIndex(tab => tab.id === newTabId)
  if (at < 0) return group
  return layTabsSideBySide(
    {
      ...group,
      tabs: [...group.tabs.slice(0, at), ...tabs, ...group.tabs.slice(at + 1)],
      activeTabIndex: at,
    },
    tabs.map(tab => tab.id)
  )
}
