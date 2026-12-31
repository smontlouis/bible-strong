import generateUUID from '~helpers/generateUUID'
import i18n, { getLanguage } from '~i18n'
import { createCommentaryData } from '~state/tabFollowing'
import { layTabColumns, type TabTableColumn } from '~state/tabTables'
import {
  getDefaultBibleTab,
  getDefaultData,
  type BibleTab,
  type TabGroup,
  type TabItem,
  type VersionCode,
} from '~state/tabs'

/** What a tile of an arrangement shows: a Tab of its own kind, or a Bible in another text. */
export type ArrangementPiece =
  | 'bible'
  | 'otherBible'
  | 'original'
  | 'strong'
  | 'commentary'
  | 'compare'
  | 'study'

type ArrangementColumn = { w: number; pieces: ArrangementPiece[] }

/** Tabs that go together, ready to open side by side from a new Tab, in columns. */
export const ARRANGEMENTS = {
  read: [{ w: 1, pieces: ['bible'] }],
  twoBibles: [
    { w: 1, pieces: ['bible'] },
    { w: 1, pieces: ['otherBible'] },
  ],
  verseStudy: [
    { w: 3, pieces: ['bible'] },
    { w: 2, pieces: ['compare', 'commentary'] },
  ],
  wordByWord: [
    { w: 3, pieces: ['bible'] },
    { w: 3, pieces: ['original'] },
    { w: 2, pieces: ['strong'] },
  ],
  commentate: [
    { w: 3, pieces: ['bible'] },
    { w: 2, pieces: ['commentary'] },
  ],
  sermon: [
    { w: 1, pieces: ['bible', 'commentary'] },
    { w: 1, pieces: ['study'] },
  ],
  everything: [
    { w: 3, pieces: ['bible', 'original'] },
    { w: 2, pieces: ['commentary', 'compare'] },
    { w: 2, pieces: ['strong'] },
  ],
} satisfies Record<string, ArrangementColumn[]>
export type Arrangement = keyof typeof ARRANGEMENTS

export const getArrangementColumns = (arrangement: Arrangement): ArrangementColumn[] =>
  ARRANGEMENTS[arrangement]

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

/** The Bible put beside the default one of a language, for who has not chosen one yet. */
const OTHER_VERSIONS: Record<string, VersionCode> = {
  fr: 'DBY',
  en: 'BSB',
  es: 'VBL',
  pt: 'BPM',
  de: 'ELB1905',
  it: 'DIO1885',
  nl: 'OPV',
}

/** What a Tab opens on beside a text: its passage, its verse, or the list of its kind. */
const createPiece = (
  piece: ArrangementPiece | TabItem['type'],
  text: BibleTab,
  parallelVersions: VersionCode[]
): TabItem => {
  const { selectedBook, selectedChapter, selectedVerse, selectedVersion } = text.data
  switch (piece) {
    case 'bible':
      return text
    case 'otherBible': {
      const defaultVersion = getDefaultBibleTab().data.selectedVersion
      const versions = [
        ...parallelVersions,
        OTHER_VERSIONS[getLanguage()] ?? OTHER_VERSIONS.en,
        defaultVersion,
      ]
      return createBible(
        versions.find(version => version !== selectedVersion),
        text
      )
    }
    case 'original': {
      const original = createBible(ORIGINAL_VERSION, text)
      original.data.interlinearMode = 'interlinear'
      return original
    }
    case 'commentary':
      return {
        ...createTab('commentary'),
        data: createCommentaryData({
          book: selectedBook.Numero,
          chapter: selectedChapter,
          version: selectedVersion,
        }),
      } as TabItem
    case 'compare': {
      const verseKey = `${selectedBook.Numero}-${selectedChapter}-${selectedVerse}`
      return {
        ...createTab('compare'),
        data: { selectedVerses: { [verseKey]: true }, sourceVersion: selectedVersion },
      } as TabItem
    }
    default:
      return createTab(piece)
  }
}

const createBible = (version: VersionCode | undefined, read?: BibleTab): BibleTab => {
  const tab = getDefaultBibleTab(version)
  if (!read) return tab
  const { selectedBook, selectedChapter, selectedVerse } = read.data
  const position = { selectedBook, selectedChapter, selectedVerse }
  return { ...tab, title: read.title, data: { ...tab.data, ...position, temp: position } }
}

/** What a new Tab laid beside a text becomes: a second Bible is in another version. */
export const createTabBeside = (
  type: TabItem['type'],
  read: BibleTab | undefined,
  parallelVersions: VersionCode[] = []
): TabItem =>
  createPiece(
    type === 'bible' && read ? 'otherBible' : type,
    read ?? getDefaultBibleTab(),
    parallelVersions
  )

export type ArrangementTabs = { w: number; tabs: TabItem[] }[]

/**
 * The Tabs of an arrangement, in columns, on the passage of `read`, the text last opened. A second
 * Bible is the one the reader last put in parallel, if any.
 */
export const createArrangement = (
  arrangement: Arrangement,
  read?: BibleTab,
  parallelVersions: VersionCode[] = []
): ArrangementTabs => {
  const columns = getArrangementColumns(arrangement)
  const hasOriginal = columns.some(({ pieces }) => pieces.includes('original'))
  // Beside the original text goes one the reader can read.
  const readVersion = read?.data.selectedVersion
  const text = createBible(
    hasOriginal && readVersion === ORIGINAL_VERSION ? undefined : readVersion,
    read
  )
  return columns.map(({ w, pieces }) => ({
    w,
    tabs: pieces.map(piece => createPiece(piece, text, parallelVersions)),
  }))
}

/** The Bible text last worked in, which a new arrangement opens on. */
export const getLastReadText = (tabs: TabItem[], recentTabIds: string[]) => {
  const texts = tabs.filter((tab): tab is BibleTab => tab.type === 'bible')
  return recentTabIds.flatMap(id => texts.find(tab => tab.id === id) ?? []).concat(texts)[0]
}

/** Opens Tabs side by side in the place of a new Tab. The first one leads. */
export const openArrangement = (
  group: TabGroup,
  newTabId: string,
  columns: ArrangementTabs
): TabGroup => {
  const at = group.tabs.findIndex(tab => tab.id === newTabId)
  if (at < 0) return group
  const tabs = columns.flatMap(column => column.tabs)
  const opened = {
    ...group,
    tabs: [...group.tabs.slice(0, at), ...tabs, ...group.tabs.slice(at + 1)],
    activeTabIndex: at,
  }
  if (tabs.length < 2) return opened
  return layTabColumns(
    opened,
    columns.map(({ w, tabs }): TabTableColumn => ({ w, tabs: tabs.map(tab => tab.id) }))
  )
}
