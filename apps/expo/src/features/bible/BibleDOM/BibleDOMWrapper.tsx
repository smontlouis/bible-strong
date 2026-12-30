import type { JourneyCelebrationView } from './JourneyCelebration'
import { useTopBarArea } from '~helpers/useTopBarArea'
import { useReaderBookPose } from '~helpers/useBookPose'
import {
  bookCurlRequests,
  bookPageTurnAtom,
  bookPageTurnOutcomeAtom,
  bookPagingAtom,
  bookRightToLeftAtom,
  bookReaderFrames,
} from '../bookPageTurn'
import { useBookPageCurl } from '../useBookPageCurl'
import { useBookCurlGesture } from '../pageCurl/useBookCurlGesture'
import { GestureDetector } from 'react-native-gesture-handler'
import { useResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'
import { floatingMiniPlayerHeightAtom } from '~features/app-switcher/utils/floatingMiniPlayer'
import type { View } from 'react-native'
import { getPassageContextHeaderHeight } from '../passagePreviewPresentation'
import type { PlanDayStepView } from './PlanDayStepCard'
import type { LabeledCommentaryChip } from './InlineCommentaryChips'
import type { FocusStudyTranslations, FocusVerseStudy } from '../focusStudy/focusVerseStudyTypes'
import { getEntityChipListState } from '~common/entityChips'
import type { TagsObj } from '~common/types'
import { createVerseEndpoint } from '~features/studyRelations/endpoints'
import { useRelationCount } from '~features/studyRelations/useRelationCount'
import { useOpenEntityRelations } from '~features/studyRelations/useOpenEntityRelations'
import { webFontFamily } from '~helpers/webFontFamily'
import { useTheme } from '~themes/ThemeProvider'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { getDefaultStore } from 'jotai/vanilla'
import { useEffect, useRef, useState } from 'react'
import type { BibleChapterLocation } from '~state/bibleTabRecipes'
import { useTranslation } from 'react-i18next'
import { AppState, Platform, useWindowDimensions, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isBibleOverlayOpenAtom, isFullScreenBibleAtom } from 'src/state/app'
import { isRepairingBibleDatabaseAtom } from '~state/bibleDatabaseRepair'
import {
  readingBookmarkAtom,
  readingControlsShownAtom,
  readingModeRoomAtom,
} from '~state/readingMode'
import { useAudioVerse } from '~features/bible-audio/useAudioVerse'
import { BOOK_BOTTOM_GAP, BOOK_HEADER_ROOM } from './bookPages'
import {
  activeTabIdAtom,
  appSwitcherModeAtom,
  BibleContextDisplayMode,
  ParallelColumnWidth,
  ParallelDisplayMode,
  sideBySideTabsAtom,
  VersionCode,
} from 'src/state/tabs'
import BibleDOMComponent from './BibleDOMComponent'
import { useStabilizedChapterContent } from './stabilizedChapterContent'
import {
  sortVersesToTags,
  getAnnotationNotesInfo,
  getVerseRelationsMetadata,
} from './computeVerseMetadata'
import { Book } from '~assets/bible_versions/books-desc'
import type { Bookmark } from '~common/types'
import { Pericope, SelectedCode, Tag, Verse, VerseIds, StudyNavigateBibleType } from '~common/types'
import Box from '~common/ui/Box'
import {
  BIBLE_FORM_SHEET_HEADER_HEIGHT,
  HEADER_HEIGHT,
} from '~features/app-switcher/utils/constants'
import { appLogger } from '~helpers/agentObservability'
import { BibleError } from '~helpers/bibleErrors'
import type { InterlinearMode } from '~helpers/interlinearDisplayMode'
import { toast } from '~helpers/toast'
import { createOfflineCopyId } from '~helpers/offlineCopyId'
import type { BibleReaderSettings } from '../bibleReaderSettings'
import {
  HighlightsObj,
  LinksObj,
  NotesObj,
  StudyRelationsObj,
  WordAnnotationsObj,
} from '~redux/modules/user'
import type { CrossVersionAnnotation } from '~redux/selectors/bible'
import type { RelationEndpoint, RelationKind, RelationType } from '~features/studyRelations/domain'
import type { StrongLexiconChapterEntity } from '~features/resources/strongLexiconAccess'
import type { EntityPortraitSources } from '~features/lexique/entityPortraits'
import type { StrongLexiconModuleAvailability } from '~helpers/strongLexiconModules'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import type { AnnotationType } from '../hooks/useAnnotationMode'
import { BibleDOMTranslations } from './TranslationsContext'
import AndroidWebViewWarningModal from '../AndroidWebViewWarningModal'
import { useDownloadItemStatus } from '~helpers/useDownloadQueue'
import type { ResolvedPassageMediaChapter } from '../passageMedia'
import type { BookIntroductionView } from '~features/bookIntroduction/bookIntroductionView'
import useConnection from '~helpers/useConnection'
import { usePageEndRoom } from '~features/app-switcher/usePageEndRoom'
import { getOriginalBookTitle } from '~helpers/originalBookTitles'
import {
  getReadingBookName,
  getVersionTextLanguage,
  translateForReading,
} from '~helpers/readingLanguage'
import { subscribeToHardwareBackPress } from '~helpers/hardwareBackPress'
import type { ReaderIntentHandler, ReaderPageSignal } from '../readerIntent/types'
import type { BibleDOMPaint } from '../sharedBibleDOMPaint'
import { decodeChapterVisit } from '~features/reading-journal/readingDetection'
import { recordChapterVisit } from '~features/reading-journal/recordReading'
import {
  noteReadingDebugVisit,
  useReadingDebugFeed,
} from '~features/reading-journal/readingDebugFeed'

/**
 * A parallel column numbered differently from the main version (LSG beside the KJV): which of
 * its verses stand opposite each verse of the main version's chapter, through the
 * versification table rather than by verse number. Each verse keeps its own number.
 */
export type ParallelColumnAlignment = {
  // The main version's chapter the column was aligned to
  book: number
  chapter: number
  // Main verse number → the keys of the column's verses shown opposite it, in order
  versesByMainVerse: Record<string, string[]>
  // Main verses merged with another one in the column: their verse is shown in that row
  continuedMainVerses: string[]
}

export type ParallelVerse = {
  id: VersionCode
  // The column's verses, with their own keys; an aligned column may hold another chapter's
  verses: Verse[]
  error?: BibleError
  interlinearMode?: InterlinearMode
  // Not loaded yet for the chapter shown: the column holds a placeholder
  isLoading?: boolean
  // Numbered differently from the main version: rows follow the versification table
  alignment?: ParallelColumnAlignment
}

/** A Strong or interlinear button of a parallel column title. */
export type ColumnTextModeControl = {
  active: boolean
}

/** The text-mode buttons of one parallel column; a version without the mode has none. */
export type ColumnTextModeControls = {
  strong?: ColumnTextModeControl
  interlinear?: ColumnTextModeControl
}

export type TaggedVerse = {
  lastVerse: string
  tags: Tag[]
  date: number
  color: string
  verseIds: string[]
}

export type RootStyles = {
  settings: BibleReaderSettings
}

export type PericopeChapter = Pericope[string][string]

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/** What the page tells of itself, once the bridge has carried it (ADR-0098). */
const decodePageSignal = (value: unknown): ReaderPageSignal | undefined => {
  if (!isRecord(value)) return undefined
  switch (value.kind) {
    case 'mounted':
      return { kind: value.kind }
    case 'overlay-open':
      return typeof value.open === 'boolean' ? { kind: value.kind, open: value.open } : undefined
    case 'toast':
      if (typeof value.message !== 'string' || !value.message) return undefined
      if (
        value.type !== undefined &&
        !['info', 'warning', 'error'].includes(value.type as string)
      ) {
        return undefined
      }
      return {
        kind: value.kind,
        message: value.message,
        ...(value.type !== undefined && { type: value.type as 'info' | 'warning' | 'error' }),
      }
    case 'painted':
      return typeof value.tabId === 'string' &&
        typeof value.book === 'number' &&
        typeof value.chapter === 'number'
        ? { kind: value.kind, tabId: value.tabId, book: value.book, chapter: value.chapter }
        : undefined
    case 'book-paging':
      return typeof value.paging === 'boolean'
        ? { kind: value.kind, paging: value.paging, rightToLeft: value.rightToLeft === true }
        : undefined
    case 'book-swipe':
    case 'book-turn':
      return value.direction === 'next' || value.direction === 'previous'
        ? { kind: value.kind, direction: value.direction }
        : undefined
    case 'book-page-turn':
      return typeof value.id === 'number' &&
        (value.outcome === 'turned' || value.outcome === 'refused')
        ? { kind: value.kind, id: value.id, outcome: value.outcome }
        : undefined
    case 'reading': {
      const visit = decodeChapterVisit(value)
      if (!visit) return undefined
      return {
        kind: value.kind,
        ...visit,
        ...(value.checkpoint === true && { checkpoint: true }),
      }
    }
    default:
      return undefined
  }
}

const getTextLanguages = (versionIds: string[]) =>
  Object.fromEntries(
    versionIds.flatMap(versionId => {
      const language = getVersionTextLanguage(versionId)
      return language ? [[versionId, language]] : []
    })
  )

/** Reading mode's parallel versions: none, and the same list every render. */
const NO_PARALLEL_VERSES: ParallelVerse[] = []
/** Wide on the web: the last verse stops above the chapter's floating buttons. */
const CHAPTER_CONTROLS_ROOM = 96
const DOM_WEBVIEW_BACKGROUND_COLOR = 'transparent'
const DOM_WEBVIEW_INITIAL_SCRIPT =
  "document.documentElement.style.backgroundColor='transparent';document.body.style.backgroundColor='transparent';document.body.style.margin='0';true;"

export type WebViewProps = {
  /** The Tab shown: the page stamps it on each Reader intent. */
  tabId: string
  /** Every Reader intent of the page goes through here (ADR-0098). */
  onReaderIntent: ReaderIntentHandler
  /** The page painted the verses of a chapter (the shared Android page, for Tab previews). */
  onContentPainted?: (paint: BibleDOMPaint) => void
  book: Book
  chapter: number
  isLoading: boolean
  personalBibleDataEnabled?: boolean
  setSelectedVerse: (selectedVerse: number) => void
  version: VersionCode
  interlinearMode?: InterlinearMode
  contextDisplayMode: BibleContextDisplayMode
  isSelectionMode: StudyNavigateBibleType | undefined
  verses: Verse[]
  parallelVerses: ParallelVerse[]
  parallelColumnWidth?: ParallelColumnWidth
  parallelDisplayMode?: ParallelDisplayMode
  /** Parallel reading: the Strong and interlinear buttons of each column, 0 being the main one. */
  columnTextModeControls?: ColumnTextModeControls[]

  focusVerses: (string | number)[] | undefined
  selectedVerses: VerseIds
  /** The version the selected verses belong to (parallel reading). */
  selectedVersesVersion?: VersionCode
  highlightedVerses: HighlightsObj
  notedVerses: NotesObj
  allNotes: NotesObj
  bookmarkedVerses: Record<number, Bookmark>
  linkedVerses: LinksObj
  allLinks: LinksObj
  studyRelations: StudyRelationsObj
  wordAnnotations: WordAnnotationsObj
  settings: BibleReaderSettings
  verseNavigationRequest?: number
  verseToScroll: number | undefined
  pericopeChapter: PericopeChapter
  // Section headings of the parallel versions, for the displayed chapter
  parallelPericopeChapters?: Record<string, PericopeChapter | undefined>
  passageMedia: ResolvedPassageMediaChapter
  selectedCode: SelectedCode | null
  /** Plan mode shows its banner under the header, focus or not. */
  inPlan?: boolean
  /** Plan mode: the way on to the next element of the day, under the passage's last chapter. */
  planDayStep?: PlanDayStepView
  // Annotation mode props
  annotationMode?: boolean
  clearSelectionTrigger?: number
  applyAnnotationTrigger?: { count: number; color: string; type: AnnotationType }
  eraseSelectionTrigger?: number
  clearAnnotationSelectionTrigger?: number
  selectedAnnotationId?: string | null
  // Cross-version annotations
  wordAnnotationsInOtherVersions?: Record<string, CrossVersionAnnotation[]>
  // Verse tags
  taggedVersesInChapter?: Record<number, number>
  versesWithNonHighlightTags?: Record<number, boolean>
  isFormSheet?: boolean
  /** The reader is the screen in front: the Android back button may close an overlay of its page. */
  isReaderInFront?: boolean
  // Red words data
  redWords?: Record<string, { start: number; end: number }[]> | null
  // Red words of the parallel versions, by version
  parallelRedWords?: Record<string, Record<string, { start: number; end: number }[]> | null>
  inlineCommentaries?: {
    introduction: LabeledCommentaryChip[]
    afterVerses: Record<number, LabeledCommentaryChip[]>
  }
  chapterEntities: StrongLexiconChapterEntity[]
  chapterEntitiesLoaded: boolean
  /** The portraits of the chapter's entities, by unique name (ADR-0089). */
  chapterEntityPortraits: EntityPortraitSources
  /** The chapter's characters whose card is new to the reader: unique name → card (ADR-0090). */
  chapterNewCards: Record<string, string>
  /** What the foot of the chapter says once its reading changed « Mon parcours » (prototype). */
  journeyCelebration?: JourneyCelebrationView
  /** What the reader gathers under the studied verse of a focus (ADR-0088). */
  focusStudy?: FocusVerseStudy
  focusStudyTranslations?: FocusStudyTranslations
  /** The label of Strobi's introduction at the head of the chapter, for a reader who sees it. */
  chapterIntroduction?: string
  /** The page of the Book introduction, drawn in place of the verses (ADR-0121). */
  bookIntroduction?: BookIntroductionView
  /** The chapter the next page turn opens, announced on the last page in book reading. */
  nextChapter?: BibleChapterLocation
  chapterEntityModuleStatus: StrongLexiconModuleAvailability['status'] | null
  chapterEntityDownloadState: BibleDOMDownloadState
  error?: BibleError | null
}

export type BibleDOMDownloadState = {
  status?: 'queued' | 'downloading' | 'inserting' | 'completed' | 'failed' | 'cancelled'
  progress: number
  error?: string
}

export type NotedVerse = {
  id?: string
  title: string
  description: string
  date: number
  tags?: {
    [x: string]: Tag
  }
  key: string
  verses: string
  verseIds: string[]
}

export type LinkedVerse = {
  id?: string
  url: string
  title: string
  linkType: string
  date: number
  tags?: {
    [x: string]: Tag
  }
  key: string
  verses: string
}

export type VerseRelationItem = {
  key: string
  relationId: string
  relationType: RelationType
  relationKind: RelationKind
  activeEndpoint?: RelationEndpoint
  targetEndpoint: RelationEndpoint
  targetType: RelationEndpoint['type']
  label: string
  targetIsAvailable: boolean
  targetEntityExists: boolean
  verseIds: string[]
  updatedAt: number
}

export const BibleDOMWrapper = ({
  tabId,
  onReaderIntent,
  onContentPainted,
  verses,
  parallelVerses,
  parallelColumnWidth = 75,
  parallelDisplayMode = 'horizontal',
  columnTextModeControls,
  focusVerses,
  selectedVerses,
  selectedVersesVersion,
  highlightedVerses,
  notedVerses,
  allNotes,
  bookmarkedVerses,
  linkedVerses,
  allLinks,
  studyRelations,
  wordAnnotations,
  settings,
  verseToScroll,
  verseNavigationRequest,
  contextDisplayMode,
  version,
  interlinearMode,
  pericopeChapter,
  passageMedia,
  book,
  chapter,
  isSelectionMode,
  selectedCode,
  inPlan,
  planDayStep,
  annotationMode,
  clearSelectionTrigger,
  applyAnnotationTrigger,
  eraseSelectionTrigger,
  clearAnnotationSelectionTrigger,
  selectedAnnotationId,
  wordAnnotationsInOtherVersions,
  taggedVersesInChapter,
  versesWithNonHighlightTags,
  isFormSheet,
  isReaderInFront = false,
  redWords,
  parallelRedWords,
  parallelPericopeChapters,
  inlineCommentaries,
  chapterEntities,
  chapterEntitiesLoaded,
  chapterEntityPortraits,
  chapterNewCards,
  journeyCelebration,
  focusStudy,
  focusStudyTranslations,
  chapterIntroduction,
  bookIntroduction,
  nextChapter,
  chapterEntityModuleStatus,
  chapterEntityDownloadState,
  isLoading,
  personalBibleDataEnabled = true,
  error,
}: WebViewProps) => {
  const { width: windowWidth } = useWindowDimensions()
  const keepControlsVisible = windowWidth >= 768
  const isConnected = useConnection()

  const setIsFullScreenBible = useSetAtom(isFullScreenBibleAtom)
  useEffect(() => {
    if (keepControlsVisible) setIsFullScreenBible(false)
  }, [keepControlsVisible, setIsFullScreenBible])

  const setIsBibleOverlayOpen = useSetAtom(isBibleOverlayOpenAtom)
  const isBibleOverlayOpenRef = useRef(false)
  const [isPageOverlayOpen, setIsPageOverlayOpen] = useState(false)
  // The page measures reading only while the reader is in front, the app active and the tab grid
  // closed (ADR-0128).
  const appSwitcherMode = useAtomValue(appSwitcherModeAtom)
  const [isAppActive, setIsAppActive] = useState(AppState.currentState !== 'background')
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state =>
      setIsAppActive(state === 'active')
    )
    return () => subscription.remove()
  }, [])
  const readingDebug = useReadingDebugFeed(book.Numero, chapter)
  const [closeOverlayTrigger, setCloseOverlayTrigger] = useState(0)
  const wasFullScreenBeforeOverlayRef = useRef(false)
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const isWideWindow = useResponsiveWorkspace()
  const keepsPlaceOnSelection = Platform.OS === 'web' && isWideWindow
  const passageEndRoom = usePageEndRoom(CHAPTER_CONTROLS_ROOM)
  // Verses read alone have neither chapter arrows nor play button under them.
  const endRoom = contextDisplayMode === 'focused' ? passageEndRoom : CHAPTER_CONTROLS_ROOM
  const { t } = useTranslation()
  const focusedEndpoint =
    personalBibleDataEnabled && focusVerses?.length
      ? createVerseEndpoint(
          focusVerses.map(verse => `${book.Numero}-${chapter}-${verse}`),
          undefined,
          version
        )
      : null
  const focusedRelationCount = useRelationCount(focusedEndpoint)
  const openFocusedRelations = useOpenEntityRelations()
  const focusedTags: TagsObj = {}
  for (const verse of personalBibleDataEnabled ? (focusVerses ?? []) : []) {
    Object.assign(focusedTags, highlightedVerses[`${book.Numero}-${chapter}-${verse}`]?.tags)
  }
  const focusedMetadataItems = getEntityChipListState({
    tags: focusedTags,
    relationCount: focusedRelationCount,
    canOpenRelations: !!focusedEndpoint,
  }).items

  const pushRouteOnce = usePushRouteOnce()
  const isResettingDatabase = useAtomValue(isRepairingBibleDatabaseAtom)
  const errorDownloadItemId = createOfflineCopyId({
    kind: 'bible',
    versionId: error?.version ?? version,
  })
  const queueState = useDownloadItemStatus(errorDownloadItemId)
  const errorDownloadState: BibleDOMDownloadState | undefined =
    error && Platform.OS !== 'web'
      ? {
          status: queueState?.status,
          progress:
            queueState?.status === 'inserting'
              ? (queueState.insertProgress ?? 0)
              : (queueState?.downloadProgress ?? 0),
          error: queueState?.error,
        }
      : undefined

  const {
    verses: stableVerses,
    parallelVerses: stableParallelVerses,
    pericopeChapter: stablePericopeChapter,
    parallelPericopeChapters: stableParallelPericopeChapters,
  } = useStabilizedChapterContent(
    { verses, parallelVerses, pericopeChapter, parallelPericopeChapters },
    isLoading
  )

  useEffect(
    () => () => {
      if (!isBibleOverlayOpenRef.current) return
      isBibleOverlayOpenRef.current = false
      setIsBibleOverlayOpen(false)
      setIsFullScreenBible(wasFullScreenBeforeOverlayRef.current)
    },
    [setIsBibleOverlayOpen, setIsFullScreenBible]
  )

  // Android back closes the overlay of the page, as its close button does, while the reader is in
  // front: a screen opened from the overlay keeps its own back.
  useEffect(() => {
    if (!isPageOverlayOpen || !isReaderInFront) return
    return subscribeToHardwareBackPress(() => {
      setCloseOverlayTrigger(count => count + 1)
      return true
    })
  }, [isPageOverlayOpen, isReaderInFront])

  // Gate verses delivery: don't send real data until the DOM component
  // has mounted and its bridge message listener is active. This prevents
  // the race condition where prop updates are lost during WebView init.
  const [isDOMMounted, setIsDOMMounted] = useState(false)
  const versesToSend = isDOMMounted ? stableVerses : []

  // Trim settings to only include active theme colors (reduces bridge serialization by ~3.8KB)
  const trimmedSettings = {
    ...settings,
    fontFamily: Platform.OS === 'web' ? webFontFamily(settings.fontFamily) : settings.fontFamily,
    colors: { [settings.theme]: settings.colors[settings.theme] },
  } as typeof settings

  // Translations for the DOM component (which can't access i18n directly)
  const translations: BibleDOMTranslations = {
    parallelVersionNotFound: t('bible.error.parallelVersionNotFound'),
    parallelChapterNotFound: t('bible.error.parallelChapterNotFound'),
    parallelLoadError: t('bible.error.parallelLoadError'),
    exitFocus: t('tab.exitFocus'),
    chooseStrongDisplay: t('Choisir l’affichage de la Bible Strong'),
    originalTextOptions: t('Options du texte original'),
    resourceFailureDetails: {
      'Référence introuvable': t('Référence introuvable'),
      'app.youAreOffline': t('app.youAreOffline'),
      'resource.status.offlineNotInstalled': t('resource.status.offlineNotInstalled'),
      'resource.status.onlineUnsupported': t('resource.status.onlineUnsupported'),
      'bible.error.databaseCorrupted': t('bible.error.databaseCorrupted'),
      'resource.action.temporarilyUnavailable': t('resource.action.temporarilyUnavailable'),
      'bible.error.integrityFailure': t('bible.error.integrityFailure'),
      'bible.error.unknown': t('bible.error.unknown'),
    },
    goToDownloads: t('bible.error.goToDownloads'),
    downloadVersion: t('bible.error.downloadVersion'),
    repairOfflineCopy: t('resource.action.repairOfflineCopy'),
    connectionRequired: t('resource.action.connectionRequired'),
    downloading: t('bible.error.downloading'),
    inserting: t('bible.error.inserting'),
    resetDatabase: t('bible.error.resetDatabase'),
    retry: t('bible.error.retry'),
    openCanonicalBibleNote: t('Afficher la note'),
    pericopeIndex: t('Péricopes'),
    passageMediaTitle: t('bible.passageMedia.title'),
    passageMediaClose: t('Fermer'),
    passageMediaOpenInYoutube: t('bible.passageMedia.openInYoutube'),
    passageMediaBookName: t(book.Nom),
    passageMediaChapter: chapter,
    passageMediaSections: {
      introduction: t('bible.passageMedia.sections.introduction'),
      passages: t('bible.passageMedia.sections.passages'),
      chapterResources: t('bible.passageMedia.sections.chapterResources'),
    },
    bookPagesLeft: {
      none: t('bible.readingMode.lastPage'),
      one: t('bible.readingMode.onePageLeft'),
      other: t('bible.readingMode.pagesLeft', { pages: '%n' }),
    },
    textLanguages: getTextLanguages([version, ...parallelVerses.map(column => column.id)]),
    // The frame of the text speaks the version's language (the app's for Hebrew, Greek, Latin)
    chapterOpening: {
      bookName: getReadingBookName(book, version),
      chapter: translateForReading('Chapitre', version),
      psalm: translateForReading('Psaume', version),
      originalTitle: getOriginalBookTitle(book.Numero, version),
      introduction: chapterIntroduction,
      introductionLabel: chapterIntroduction ? t('chapterIntro.accessibilityLabel') : undefined,
    },
  }
  const chapterEntityTranslations = {
    title: t('bible.chapterEntities.title'),
    groups: {
      person: t('bible.chapterEntities.people'),
      place: t('bible.chapterEntities.places'),
      group: t('bible.chapterEntities.groups'),
      supernatural: t('bible.chapterEntities.supernatural'),
      other: t('bible.chapterEntities.others'),
    },
    // Keeps {{name}} for the web view, which puts each entity's name in it.
    openEntity: t('bible.chapterEntities.open', { interpolation: { skipOnVariables: true } }),
    openNewCard: t('bible.chapterEntities.openNewCard', {
      interpolation: { skipOnVariables: true },
    }),
    openMap: t('bible.chapterEntities.openMap'),
    empty: t('bible.chapterEntities.empty'),
    downloadTitle: t('strongLexicon.biblicalEntities'),
    downloadDescription: t('strongLexicon.biblicalEntitiesDescription'),
    downloading: t('bible.error.downloading'),
    downloadFailed: t('bible.chapterEntities.downloadFailed'),
    dismiss: t('bible.chapterEntities.dismissAccessibility'),
  }
  // The signals of the page itself: no rule refuses them, and nothing answers them.
  const handlePageSignal = (value: unknown) => {
    const signal = decodePageSignal(value)
    if (!signal) {
      appLogger.captureError(
        'webview',
        'reader_page_signal.rejected',
        new Error('READER_PAGE_SIGNAL_REJECTED'),
        { kind: isRecord(value) ? value.kind : undefined }
      )
      return
    }
    appLogger.debug('webview', 'reader_page_signal', { kind: signal.kind })

    switch (signal.kind) {
      case 'overlay-open': {
        if (signal.open === isBibleOverlayOpenRef.current) return
        if (signal.open) {
          wasFullScreenBeforeOverlayRef.current = getDefaultStore().get(isFullScreenBibleAtom)
        }
        isBibleOverlayOpenRef.current = signal.open
        setIsPageOverlayOpen(signal.open)
        setIsBibleOverlayOpen(signal.open)
        setIsFullScreenBible(signal.open ? true : wasFullScreenBeforeOverlayRef.current)
        return
      }
      case 'toast': {
        const message = t(signal.message)
        if (signal.type === 'warning') toast.warning(message)
        else if (signal.type === 'error') toast.error(message)
        else toast.info(message)
        return
      }
      case 'painted': {
        onContentPainted?.({ tabId: signal.tabId, book: signal.book, chapter: signal.chapter })
        return
      }
      case 'reading': {
        noteReadingDebugVisit(signal, recordChapterVisit(signal))
        return
      }
      case 'book-paging': {
        const store = getDefaultStore()
        store.set(bookPagingAtom, { ...store.get(bookPagingAtom), [tabId]: signal.paging })
        store.set(bookRightToLeftAtom, {
          ...store.get(bookRightToLeftAtom),
          [tabId]: signal.rightToLeft === true,
        })
        return
      }
      case 'book-swipe':
      case 'book-turn': {
        const request = { tabId, direction: signal.direction, swipe: signal.kind === 'book-swipe' }
        // Without the curl (Android, web, reduced motion, the wide layout's sidebar shown), the page
        // changes without animation.
        if (!bookCurlRequests.handle?.(request)) {
          getDefaultStore().set(bookPageTurnAtom, {
            tabId,
            direction: signal.direction,
            id: Date.now(),
          })
        }
        return
      }
      case 'book-page-turn': {
        const store = getDefaultStore()
        store.set(bookPageTurnOutcomeAtom, {
          tabId,
          id: signal.id,
          outcome: signal.outcome,
        })
        // Answered, the turn is done: kept, a page made again later would take it for a new one and
        // play it on entering reading mode (a chapter forward).
        if (store.get(bookPageTurnAtom)?.id === signal.id) store.set(bookPageTurnAtom, null)
        return
      }
      case 'mounted': {
        appLogger.info('webview', 'bible_dom.mounted', {
          version,
          book: book.Numero,
          chapter,
        })
        setIsDOMMounted(true)
        return
      }
    }
  }

  // Pre-compute verse metadata on native side (avoids DOM JS thread work)
  const taggedVerses = sortVersesToTags(highlightedVerses)
  // Word annotations come filtered to the versions on screen: every one of them counts.
  const { versesWithAnnotationNotes, annotationNotesCountByVerse } = getAnnotationNotesInfo(
    versesToSend,
    wordAnnotations
  )
  const relationsDisplay =
    settings.relationsDisplay ||
    (settings.notesDisplay === 'block' || settings.linksDisplay === 'block' ? 'block' : 'inline')
  const relationMetadata = getVerseRelationsMetadata(
    versesToSend,
    studyRelations,
    relationsDisplay,
    {
      notes: allNotes,
      links: allLinks,
      wordAnnotations,
    }
  )
  const topBar = useTopBarArea()
  const TOP_INSET = isFormSheet ? 0 : topBar.top
  // Held like a book, the page reads two pages at a time, one on each side of the fold, which runs
  // down the window's middle.
  // The Tab beside the one being read as a book stays as it was, and keeps its place (ADR-0137).
  const activeTabId = useAtomValue(activeTabIdAtom)
  const isBesideActive = useAtomValue(sideBySideTabsAtom) && !!tabId && tabId !== activeTabId
  const bookMode = useReaderBookPose() && !isFormSheet && !isBesideActive
  const bookPageCurl = useBookPageCurl()
  const bookPageTurn = useAtomValue(bookPageTurnAtom)
  // The audio player floats over the fold, 12 pt above the home bar (WorkspaceLayout).
  const floatingPlayerHeight = useAtomValue(floatingMiniPlayerHeightAtom)
  // Under the text, nothing but the home bar (the page marks sit at the top): the text runs down
  // to its safe area, which leaves the bar room enough, or to the audio player floating above it.
  const bookFooterRoom =
    floatingPlayerHeight > 0
      ? 12 + insets.bottom + floatingPlayerHeight + 4
      : Math.max(insets.bottom, BOOK_BOTTOM_GAP)
  const readerFrameRef = useRef<View>(null)
  // A drag anywhere on the page turns it (BookPageCurl); annotating, a drag selects words instead,
  // and a selection held at the side of the pages turns them (useTouchSelection).
  const bookCurlGesture = useBookCurlGesture(bookMode && bookPageCurl && !annotationMode)
  useEffect(() => {
    if (!bookMode || !bookPageCurl) return
    bookReaderFrames.set(tabId, readerFrameRef)
    return () => bookReaderFrames.delete(tabId, readerFrameRef)
  }, [bookMode, bookPageCurl, tabId])
  const [bookCreaseX, setBookCreaseX] = useState<number>()
  const measureBookCrease = () => {
    if (!bookMode) return
    readerFrameRef.current?.measureInWindow(x => setBookCreaseX(windowWidth / 2 - x))
  }
  useEffect(() => {
    measureBookCrease()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookMode, windowWidth])
  const contentInsetTop = Platform.OS === 'ios' ? Math.min(0, TOP_INSET - insets.top) : 0
  // In reading mode the status bar comes and goes with the buttons (WorkspaceLayout), and the safe
  // area with it. The pages keep its room free all the time (readingModeRoomAtom), so it floats over
  // their margin: they neither move nor break into pages anew at each tap. At the top, the header
  // row of the pages sits beside it; the text starts below it. At the sides no room is kept, as in
  // Books: the status bar's column (an iPhone Duo held open) shows only at a tap, over the text.
  const readingRoom = useAtomValue(readingModeRoomAtom)
  const readingControlsShown = useAtomValue(readingControlsShownAtom)
  // The chapter's bookmark, as a ribbon over the pages, and the verse the audio is on, which turns
  // them (reading mode).
  const readingBookmark = useAtomValue(readingBookmarkAtom)
  const bookAudioVerse = useAudioVerse({
    enabled: bookMode,
    tabId,
    version,
    book: book.Numero,
    chapter,
    // The same list every render: a new one would make a new measure, and render again.
    verses: stableVerses,
  })
  const bookTopInset = Math.max(0, readingRoom.top - BOOK_HEADER_ROOM)
  const headerHeight =
    (isFormSheet ? BIBLE_FORM_SHEET_HEADER_HEIGHT : HEADER_HEIGHT) +
    getPassageContextHeaderHeight(focusVerses, annotationMode, inPlan)
  const nativeLayerZIndex = Platform.OS === 'web' ? 0 : -1
  const webInlineScrollStyle =
    Platform.OS === 'web'
      ? ({
          overflowY: 'auto',
          scrollbarGutter: 'stable',
          overscrollBehaviorY: 'contain',
          WebkitOverflowScrolling: 'touch',
        } satisfies ViewStyle & {
          overflowY: 'auto'
          scrollbarGutter: 'stable'
          overscrollBehaviorY: 'contain'
          WebkitOverflowScrolling: 'touch'
        })
      : undefined

  return (
    <GestureDetector gesture={bookCurlGesture}>
      <Box
        ref={readerFrameRef}
        collapsable={false}
        onLayout={measureBookCrease}
        className="overflow-hidden border-continuous"
        style={{
          backgroundColor: theme.colors.reverse,
          zIndex: nativeLayerZIndex,
          flex: 1,
          ...webInlineScrollStyle,
        }}
      >
        <BibleDOMComponent
          tabId={tabId}
          keepsPlaceOnSelection={keepsPlaceOnSelection}
          endRoom={keepsPlaceOnSelection ? endRoom : undefined}
          onReaderIntent={onReaderIntent}
          focusedMetadataItems={focusedMetadataItems}
          onFocusedMetadataPress={async (type, id) => {
            if (type === 'relation' && focusedEndpoint) openFocusedRelations(focusedEndpoint)
            else if (type === 'tag') pushRouteOnce({ pathname: '/tag', params: { tagId: id } })
          }}
          dom={{
            useExpoDOMWebView: false,
            webviewDebuggingEnabled: __DEV__,
            allowsInlineMediaPlayback: true,
            allowsFullscreenVideo: true,
            mediaPlaybackRequiresUserAction: false,
            sharedCookiesEnabled: true,
            thirdPartyCookiesEnabled: true,
            style: {
              flex: 1,
              backgroundColor: theme.colors.reverse,
            },
            containerStyle: {
              flex: 1,
              backgroundColor: theme.colors.reverse,
              ...(Platform.OS === 'android' && {
                marginTop: TOP_INSET,
              }),
            },
            // iOS insets the page by the whole top safe area: on an open iPhone Duo in portrait the
            // header rises beside the status bar (useTopBarArea), and the text rises with it.
            ...(Platform.OS === 'ios' &&
              contentInsetTop < 0 && { contentInset: { top: contentInsetTop } }),
            // Book reading turns pages: the page itself never scrolls.
            ...(bookMode && { scrollEnabled: false, bounces: false }),
            injectedJavaScriptBeforeContentLoaded: DOM_WEBVIEW_INITIAL_SCRIPT,
            // Android only. Expo still reloads the WebView after this handler runs.
            onRenderProcessGone: ({ nativeEvent }) => {
              appLogger.captureError(
                'webview',
                'bible_dom.render_process_gone',
                new Error('BIBLE_DOM_RENDER_PROCESS_GONE'),
                {
                  errorCode: nativeEvent.didCrash ? 'RENDERER_CRASHED' : 'RENDERER_KILLED',
                  appLifecycle: AppState.currentState,
                  isDOMMounted,
                }
              )
            },
          }}
          verses={versesToSend}
          // Reading mode reads one version: the parallel ones come back when it ends.
          parallelVerses={bookMode ? NO_PARALLEL_VERSES : stableParallelVerses}
          parallelColumnWidth={parallelColumnWidth}
          parallelDisplayMode={parallelDisplayMode}
          columnTextModeControls={columnTextModeControls}
          focusVerses={focusVerses}
          selectedVerses={selectedVerses}
          selectedVersesVersion={selectedVersesVersion ?? version}
          highlightedVerses={highlightedVerses}
          bookmarkedVerses={bookmarkedVerses}
          wordAnnotations={wordAnnotations}
          settings={trimmedSettings}
          verseToScroll={verseToScroll}
          verseNavigationRequest={verseNavigationRequest}
          contextDisplayMode={contextDisplayMode}
          version={version}
          interlinearMode={interlinearMode}
          pericopeChapter={stablePericopeChapter}
          passageMedia={passageMedia}
          book={book}
          chapter={chapter}
          isSelectionMode={isSelectionMode}
          selectedCode={selectedCode}
          onPageSignal={handlePageSignal}
          translations={translations}
          chapterEntityTranslations={chapterEntityTranslations}
          inPlan={inPlan}
          planDayStep={planDayStep}
          annotationMode={annotationMode}
          clearSelectionTrigger={clearSelectionTrigger}
          applyAnnotationTrigger={applyAnnotationTrigger}
          eraseSelectionTrigger={eraseSelectionTrigger}
          clearAnnotationSelectionTrigger={clearAnnotationSelectionTrigger}
          closeOverlayTrigger={closeOverlayTrigger}
          selectedAnnotationId={selectedAnnotationId}
          // Full-page overlays in the page clear the whole status bar area.
          safeAreaTop={Platform.OS === 'ios' && !isFormSheet ? insets.top : 0}
          contentInsetTop={contentInsetTop}
          wordAnnotationsInOtherVersions={wordAnnotationsInOtherVersions}
          taggedVersesInChapter={taggedVersesInChapter}
          versesWithNonHighlightTags={versesWithNonHighlightTags}
          redWords={redWords}
          parallelRedWords={parallelRedWords}
          parallelPericopeChapters={stableParallelPericopeChapters}
          inlineCommentaries={inlineCommentaries}
          chapterEntities={chapterEntities}
          chapterEntitiesLoaded={chapterEntitiesLoaded}
          chapterEntityPortraits={chapterEntityPortraits}
          chapterNewCards={chapterNewCards}
          journeyCelebration={journeyCelebration}
          bookIntroduction={bookIntroduction}
          focusStudy={focusStudy}
          focusStudyTranslations={focusStudyTranslations}
          chapterEntityModuleStatus={chapterEntityModuleStatus}
          chapterEntityDownloadState={chapterEntityDownloadState}
          error={error}
          errorDownloadState={errorDownloadState}
          onlineOnly={Platform.OS === 'web'}
          isResettingDatabase={isResettingDatabase}
          taggedVerses={taggedVerses}
          versesWithAnnotationNotes={versesWithAnnotationNotes}
          annotationNotesCountByVerse={annotationNotesCountByVerse}
          relationItemsCount={relationMetadata.counts}
          relationItemsText={relationMetadata.items}
          annotationRelationItems={relationMetadata.annotationItems}
          isFormSheet={isFormSheet}
          keepControlsVisible={keepControlsVisible}
          isConnected={isConnected}
          trackReading={isReaderInFront && isAppActive && appSwitcherMode === 'view'}
          bookMode={bookMode}
          bookCreaseX={bookMode ? bookCreaseX : undefined}
          bookFooterRoom={bookMode ? bookFooterRoom : undefined}
          bookTopInset={bookMode ? bookTopInset : undefined}
          bookTurnsNatively={bookMode && bookPageCurl}
          bookControlsShown={bookMode && readingControlsShown}
          bookBookmarkColor={bookMode ? readingBookmark.color : undefined}
          bookAudioVerse={bookAudioVerse}
          readingDebug={readingDebug}
          bookNextChapter={
            bookMode && nextChapter
              ? {
                  // In the version's language, like the chapter's own opening
                  title: nextChapter.bookIntro
                    ? `${t('bookIntroduction.title')} · ${getReadingBookName(nextChapter.book, version)}`
                    : `${
                        nextChapter.book.Numero == 19
                          ? translateForReading('Psaume', version)
                          : getReadingBookName(nextChapter.book, version)
                      } ${nextChapter.chapter}`,
                  heading: t(
                    nextChapter.bookIntro
                      ? 'bible.bookNextChapter.headingBook'
                      : 'bible.bookNextChapter.heading'
                  ),
                  action: t('bible.bookNextChapter.continue'),
                }
              : undefined
          }
          bookPageTurn={
            bookMode && bookPageTurn?.tabId == tabId
              ? {
                  direction: bookPageTurn.direction,
                  id: bookPageTurn.id,
                  instant: bookPageTurn.instant,
                }
              : undefined
          }
        />
        {Platform.OS === 'android' && Number(Platform.Version) < 30 && (
          <AndroidWebViewWarningModal top={headerHeight + TOP_INSET} />
        )}
      </Box>
    </GestureDetector>
  )
}
