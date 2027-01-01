import { resolvePublicStrongContext } from '~features/lexique/publicStrongRoutes'
import {
  parseStrongDetailRouteParams,
  type StrongDetailRouteContext,
} from '~features/lexique/strongDetailRoutes'
import { parseResourceSidebarParams } from '~features/bible/resources/resourceSidebarParams'
import type { RootState } from '~redux/modules/reducer'
import { getNoteTitle } from '~helpers/getNoteTitle'
import generateUUID from '~helpers/generateUUID'
import verseToReference from '~helpers/verseToReference'
import i18n from '~i18n'
import type { NavigableRoute } from '~navigation/publicRouteNormalization'
import type { BibleTab, TabItem, VersionCode } from '~state/tabs'
import { createIncomingLinkTab, isSameTabContent, parseIncomingLink } from './incomingLinks'

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

/** A Strong tab, titled by its code until its entry is read. */
export const createStrongTab = (data: StrongDetailRouteContext): TabItem => ({
  id: `strong-${generateUUID()}`,
  title: data.identityCode ?? i18n.t('Lexique'),
  isRemovable: true,
  type: 'strong',
  data,
})

/**
 * The Tab that shows what a route of the side panel shows. Undefined for the pages that no Tab can
 * show: a biblical entity, the concordance of a word, a tag, a note not saved yet…
 */
export const createRouteTab = ({ pathname, params = {} }: NavigableRoute): TabItem | undefined => {
  if (pathname === '/strong') {
    const { context } = parseStrongDetailRouteParams(params)
    return context.identityCode ? createStrongTab(context) : undefined
  }
  if (pathname === '/note') {
    const noteId = text(params.noteId)
    return noteId
      ? {
          id: `notes-${generateUUID()}`,
          title: i18n.t('Notes'),
          isRemovable: true,
          type: 'notes',
          data: { noteId },
        }
      : undefined
  }
  if (pathname === '/edit-study') {
    const studyId = text(params.studyId)
    return studyId
      ? {
          id: `study-${generateUUID()}`,
          title: i18n.t('Études'),
          isRemovable: true,
          type: 'study',
          data: { studyId },
        }
      : undefined
  }
  if (pathname === '/passage-resources') {
    const { resourceType, selectedVerses } = parseResourceSidebarParams(
      text(params.resourceType),
      text(params.selectedVerses)
    )
    const [verse] = Object.keys(selectedVerses)
    const version = text(params.version) as VersionCode | undefined
    if (!verse) return undefined
    if (resourceType === 'commentary') {
      return {
        id: `commentary-${generateUUID()}`,
        title: i18n.t('Commentaires'),
        isRemovable: true,
        type: 'commentary',
        data: { verse, version },
      }
    }
    if (resourceType === 'compare') {
      return {
        id: `compare-${generateUUID()}`,
        title: i18n.t('tabs.compare'),
        isRemovable: true,
        type: 'compare',
        data: { selectedVerses, sourceVersion: version },
      }
    }
    return undefined
  }

  const query = new URLSearchParams(
    Object.entries(params).flatMap(([name, value]) =>
      typeof value === 'string' ? [[name, value]] : []
    )
  )
  const target = parseIncomingLink(`${pathname}?${query}`)
  if (!target) return undefined
  // The word pressed in the text, and its verse, go with the entry.
  if (target.kind === 'strong') {
    const { context } = parseStrongDetailRouteParams(params)
    return createStrongTab(resolvePublicStrongContext(target.identity, context))
  }
  return createIncomingLinkTab(target)
}

/** A Tab of the text that a page shows, as it stands, whatever the page was opened on. */
export const createShownTextTab = (text: BibleTab): BibleTab => {
  const { selectedBook, selectedChapter, focusVerses, bookIntro } = text.data
  return {
    ...text,
    id: `bible-${generateUUID()}`,
    title: bookIntro
      ? `${i18n.t(selectedBook.Nom)} · ${i18n.t('bookIntroduction.title')}`
      : verseToReference({
          bookNum: selectedBook.Numero,
          chapterNum: selectedChapter,
          ...(focusVerses?.length ? { verses: focusVerses } : {}),
        }),
    // A Tab reads freely: it does not stay bound to the passage of a plan.
    data: { ...text.data, selectedVerses: {}, planPassage: undefined },
  }
}

/** A note or a study is named as in the library, before its Tab is opened. */
export const nameTab = (tab: TabItem, { notes, studies }: RootState['user']['bible']): TabItem => {
  const title =
    tab.type === 'notes'
      ? getNoteTitle(notes[tab.data.noteId ?? ''], tab.title)
      : tab.type === 'study'
        ? studies[tab.data.studyId ?? '']?.title
        : undefined
  return title ? { ...tab, title } : tab
}

/** A Tab of the list that shows what `tab` shows. */
export const findSameTab = (tabs: TabItem[], tab: TabItem) =>
  tabs.find(candidate => isSameTabContent(candidate, tab))
