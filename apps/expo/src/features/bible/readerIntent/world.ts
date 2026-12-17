import { useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { getDefaultStore, type PrimitiveAtom } from 'jotai/vanilla'
import { useTranslation } from 'react-i18next'
import { Linking, Platform } from 'react-native'
import { useDispatch, useStore } from 'react-redux'
import type { BibleResource, Bookmark, Verse } from '~common/types'
import type { ConfirmDialogOptions } from '~common/ConfirmDialog/types'
import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import { useUnifiedTagsModal } from '~common/UnifiedTagsModalProvider'
import type {
  InlineCommentaryChip,
  InlineCommentaryIndex,
} from '~features/commentaries/inlineCommentaryPlacement'
import type { RelationEndpoint } from '~features/studyRelations/domain'
import { useOpenStudyObject } from '~features/studyRelations/useOpenStudyObject'
import { resetBiblesDb, type BibleVersionCoverage } from '~helpers/biblesDb'
import type { CanonicalBibleNote } from '~helpers/canonicalBibleNotes'
import { createBibleDownloadItem } from '~helpers/downloadItemFactory'
import { downloadManager } from '~helpers/downloadManager'
import type { StrongLexiconModuleAvailability } from '~helpers/strongLexiconModules'
import { createStrongLexiconModuleDownloadItem } from '~helpers/strongLexiconDownloadItems'
import type { StrongSelection } from '~helpers/strongSelection'
import { toast } from '~helpers/toast'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import type { RootState } from '~redux/modules/reducer'
import type { WordAnnotationsObj } from '~redux/modules/user'
import type { CrossVersionAnnotation } from '~redux/selectors/bible'
import type { AppDispatch } from '~redux/store'
import type { UnifiedTagsModalProps } from '~state/app'
import {
  useBibleRouteNavigation,
  type BibleRouteNavigationAdapter,
} from '~state/bibleRouteNavigation'
import type { BibleTab, VersionCode } from '~state/tabs'
import { useBookAndVersionSelector } from '../BookSelectorSheet/BookSelectorSheetProvider'
import type { AnnotationSessionState } from '../hooks/annotationSession'

/** What the reader is when an intent arrives. */
export type ReaderSnapshot = {
  tabId: string
  /** The Tab the reader shows, written through `world.store`. */
  tabAtom: PrimitiveAtom<BibleTab>
  /** The chapters the main version holds, once loaded: chapter changes follow them. */
  coverage?: BibleVersionCoverage
  /** Moving from one book to the next goes through its introduction (ADR-0121). */
  bookIntroductions?: boolean
  /** Annotation mode, as far as the reader shows personal Bible data. */
  annotationMode: boolean
  /** The annotation session of the reader: the mode, the words selected, the annotation picked. */
  annotationSession: PrimitiveAtom<AnnotationSessionState>
  /** The verses of each version on screen, as the page shows them: Word annotations read them. */
  versesByVersion: Partial<Record<VersionCode, Verse[]>>
  isFormSheet: boolean
  /** A wide screen keeps the controls visible. */
  keepControlsVisible: boolean
  /** The passage leads on to the next element of its plan day. */
  hasPlanDayStep: boolean
  /** Every column shows an interlinear presentation: the reader holds no personal Bible data. */
  hidesPersonalData: boolean
  /**
   * The versions whose every column shows an interlinear presentation (ADR-0030). A version shown
   * twice keeps its personal data while one of its columns shows its text.
   */
  interlinearReadingVersions: VersionCode[]
  /** The versions of the parallel columns on screen, after the main one. */
  parallelColumnVersions: VersionCode[]
  /**
   * The commentaries shown within the text, and the indexes of the commentary chapters they come
   * from, their ranges in the reader's numbering.
   */
  inlineCommentaries: { chips: InlineCommentaryChip[]; indexes: InlineCommentaryIndex[] }
  /** The bookmarks of the chapter, by verse, as the page shows them. */
  bookmarks: Record<number, Bookmark>
  /**
   * The Word annotations of the chapter, as the page shows them: their ranges carry no words, the
   * stored annotations do.
   */
  wordAnnotations: WordAnnotationsObj
  /** By verse, the versions not on screen that hold Word annotations of it. */
  wordAnnotationsInOtherVersions: Record<string, CrossVersionAnnotation[]>
  /**
   * Whether the biblical entities of the Strong lexicon are installed, while the chapter shows its
   * contextual information: none when it does not.
   */
  biblicalEntitiesStatus: StrongLexiconModuleAvailability['status'] | null
}

/**
 * What only `BibleViewer` holds: the text-mode sheets, the way on through a plan day, the Strong
 * sheet, the resources of a verse, the notes of the version's own text, the bookmark sheet, the
 * Word annotations of a verse in other versions, the tags of a verse, the verse a focus studies
 * and Strobi's sheet of the focus.
 */
export type ReaderPresentation =
  | { kind: 'column-text-mode'; mode: 'strong' | 'interlinear'; column: number }
  | { kind: 'plan-day-step' }
  | { kind: 'strong-selection'; selection: StrongSelection }
  /** The Strong sheet closes, if it is open. */
  | { kind: 'strong-selection-closed' }
  /** Reading mode's buttons over the page show, hide, or switch. */
  | { kind: 'reading-controls'; show: 'toggle' | false }
  | { kind: 'verse-resource'; resource: BibleResource; verseKey: string; version: VersionCode }
  | { kind: 'canonical-note'; note: CanonicalBibleNote }
  | { kind: 'bookmark'; bookmark: Bookmark }
  | { kind: 'cross-version-annotations'; verseKey: string; versions: CrossVersionAnnotation[] }
  | { kind: 'verse-tags'; verseKey: string }
  | { kind: 'studied-verse'; verse: number }
  /** Strobi's sheet of the verses in focus. */
  | { kind: 'verse-sheet' }
  /** Strobi's introduction of the chapter read. */
  | { kind: 'chapter-intro' }
  /** Strobi on the question that ends a Book introduction. */
  | { kind: 'book-reflection' }

export type Reader = {
  now(): ReaderSnapshot
  surface(presentation: ReaderPresentation): void
}

type RouteParams = Record<string, string | number | boolean | string[] | undefined>

/** A page of the application. */
export type ReaderRoute = { pathname: string; params?: RouteParams }

export type ReaderNotice = { type: 'info' | 'success' | 'warning' | 'error'; message: string }

/** An Offline copy the reader asks for. */
export type ReaderOfflineCopy = { kind: 'bible'; version: string } | { kind: 'biblical-entities' }

/** What the tags sheet is asked to tag. */
export type ReaderTagsSheet = Exclude<UnifiedTagsModalProps, false>

/** Everything a Reader intent reaches beyond the reader itself. */
export type ReaderWorld = {
  platform: typeof Platform.OS
  /** The Jotai store holding the Tab and the state of the application. */
  store: ReturnType<typeof getDefaultStore>
  /** The Redux store of the user's data: Word annotations are written there. */
  dispatch: AppDispatch
  /** The user's data as stored, words of the Word annotations included. */
  getState(): RootState
  /** The routes of a public Bible page, which replace the Tab's own navigation on the web. */
  routes?: BibleRouteNavigationAdapter
  openVersionSelector: ReturnType<typeof useBookAndVersionSelector>['openVersionSelector']
  /** Opens a page of the application, unless it is already the one on screen. */
  navigate(route: ReaderRoute): void
  /** Opens the page of a study object a Relation endpoint describes. */
  openStudyObject(endpoint: RelationEndpoint): void
  /** Opens an address outside the application. */
  openUrl(url: string): Promise<void>
  notify(notice: ReaderNotice): void
  /** Opens the tags sheet, the one of the screen the reader sits in. */
  openTags(sheet: ReaderTagsSheet): void
  /** The feedback of the device under the finger. */
  haptic(feedback: 'selection'): void
  /** Asks the reader to confirm, and resolves to the answer. */
  confirm(dialog: ConfirmDialogOptions): Promise<boolean>
  /** Puts an Offline copy in the downloads queue. Throws for a resource the catalog lacks. */
  queueOfflineCopy(copy: ReaderOfflineCopy): void
  /** Drops the cached answers under a query key: what reads them fetches them again. */
  refetch(queryKey: readonly unknown[]): Promise<void>
  /** Closes, deletes and reopens the Bible database of the device. */
  repairBibleDatabase(): Promise<void>
  t(key: string, options?: Record<string, unknown>): string
}

export const useReaderWorld = (): ReaderWorld => {
  const { openVersionSelector } = useBookAndVersionSelector()
  const routes = useBibleRouteNavigation()
  const pushRouteOnce = usePushRouteOnce()
  const openStudyObject = useOpenStudyObject()
  const { t } = useTranslation()
  const dispatch = useDispatch<AppDispatch>()
  const reduxStore = useStore<RootState>()
  const openTags = useUnifiedTagsModal()
  const confirm = useConfirmDialog()
  const queryClient = useQueryClient()
  return {
    platform: Platform.OS,
    store: getDefaultStore(),
    dispatch,
    getState: () => reduxStore.getState(),
    routes,
    openVersionSelector,
    navigate: route => pushRouteOnce(route as Parameters<typeof pushRouteOnce>[0]),
    openStudyObject: endpoint => openStudyObject({ endpoint }),
    openUrl: async url => {
      await Linking.openURL(url)
    },
    notify: ({ type, message }) => {
      if (type === 'warning') toast.warning(message)
      else if (type === 'error') toast.error(message)
      else if (type === 'success') toast.success(message)
      else toast.info(message)
    },
    openTags,
    haptic: () => {
      void Haptics.selectionAsync()
    },
    confirm,
    queueOfflineCopy: copy => {
      downloadManager.enqueue([
        copy.kind === 'bible'
          ? createBibleDownloadItem(copy.version)
          : createStrongLexiconModuleDownloadItem('entities'),
      ])
    },
    refetch: queryKey => queryClient.invalidateQueries({ queryKey }),
    repairBibleDatabase: resetBiblesDb,
    t: (key, options) => t(key, options),
  }
}
