import { getCommentaryByPublicationId } from '@bible-strong/resource-catalog/commentaries'
import { getInlineCommentaryResources } from '~features/commentaries/inlineCommentarySelection'
import {
  loadReaderInlineCommentaries,
  placeInlineCommentaries,
  summarizeInlineCommentaryChip,
} from '~features/commentaries/inlineCommentaryPlacement'
import { bibleVersification, lastVerseOfChapter } from '@bible-strong/resource-domain/versification'
import { loadReaderChapterEntities } from '~features/resources/resourceNumbering'
import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import * as Sentry from '@sentry/react-native'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Platform, useWindowDimensions, type LayoutChangeEvent } from 'react-native'
import { useIsFocused, usePathname } from 'expo-router'
import { useResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'
import { useDispatch, useSelector, useStore } from 'react-redux'
import Box, {
  RightInsetCleared,
  TouchableBox,
  useLeftInsetToClear,
  useRightInsetToClear,
} from '~common/ui/Box'
import { useReaderBookPose } from '~helpers/useBookPose'
import ReadingModeSettingsSheet from './ReadingModeSettingsSheet'
import { toReadingModeReaderSettings } from './readingModeSettings'
import Text from '~common/ui/Text'
import BibleViewport from './BibleViewport'
import BibleReaderShortcuts from './BibleReaderShortcuts'
import { useUnifiedTagsModal } from '~common/UnifiedTagsModalProvider'
import { BibleError, BibleLoadingError } from '~helpers/bibleErrors'
import { usePrevious } from '~helpers/usePrevious'
import BibleHeader from './BibleHeader'
import PassageContextButton, { PlanPassageBanner } from './PassageContextButton'
import {
  canGoToNextPlanChapter,
  canGoToPreviousPlanChapter,
  getPlanPassagePosition,
  isInPlanPassage,
} from './planPassage'
import { useAtom, useAtomValue, useSetAtom } from 'jotai/react'
import { PrimitiveAtom, getDefaultStore } from 'jotai/vanilla'
import { useTranslation } from 'react-i18next'
import { getChapterNewCards } from '~features/entity-cards/chapterCards'
import { useCardCollectionEnabled } from '~features/entity-cards/useCardCollectionEnabled'
import { chapterKey } from '~features/journey/activity'
import { useJourneyReading } from '~features/journey/useJourney'
import { journeyCelebrationView } from '~features/journey/journeyFormat'
import { useCardCatalog } from '~features/lexique/entityCardManifest'
import { useEntityPortraitCatalog } from '~features/lexique/entityPortraitManifest'
import {
  getEntityChapterPortraitHash,
  getEntityPortraitUri,
} from '~features/lexique/entityPortraits'
import {
  getEntityPortraitLocalUri,
  useEntityPortraitLocalHashes,
} from '~features/lexique/entityPortraitPack'
import { useFocusVerseStudy } from './focusStudy/useFocusVerseStudy'
import { useBookIntroductionView } from '~features/bookIntroduction/useBookIntroductionView'
import { useBookIntroductionsBetweenBooks } from '~features/bookIntroduction/useBookIntroductionsAvailable'
import { keepsBookOverviewsSmall } from '~features/bookIntroduction/bookIntroductionView'
import { getAdjacentChapter, isBookIntroduction } from '~state/bibleTabRecipes'
import {
  activeTabIdAtom,
  hasReaderColumnsAtom,
  pressedWordAtom,
  pressWordAtom,
  followWordBehindAtom,
  verseRequestsAtom,
  visibleTabIdsAtom,
} from '~state/tabs'
import { isNewTabPress } from '~features/app-switcher/newTabPress'
import {
  readingControlsShownAtom,
  readingSettingsRequestAtom,
  readingTextModeAtom,
  readingTextModeRequestAtom,
  readingPassageAtom,
  readingSelectorRequestAtom,
  readingBookmarkAtom,
  readingBookmarkRequestAtom,
  readingListenAtom,
  readingListenRequestAtom,
} from '~state/readingMode'
import { useListenToShownPassage } from './footer/useListenToShownPassage'
import { useBookAndVersionSelector } from './BookSelectorSheet/BookSelectorSheetProvider'
import { useBookIntroductionsAvailable } from '~features/bookIntroduction/useBookIntroductionsAvailable'
import { getReadingBookName } from '~helpers/readingLanguage'
import { isStrongCapableBibleVersion } from '~helpers/strongBiblePublications'
import {
  isInterlinearCapableBibleVersion,
  isInterlinearModeEnabled,
} from '~helpers/interlinearBiblePublications'
import { useAssistantAccessible } from '~features/study-assistant/assistantConfig'
import {
  fetchVerseSheet,
  verseSheetLanguage,
  verseSheetQueryKey,
  verseSheetRange,
  verseSheetStaleTime,
} from '~features/study-assistant/verseSheet'
import { introChapter, type IntroChapter } from '~features/study-assistant/chapterIntro'
import { useLingered } from '~features/study-assistant/useLingered'

import VerseSheetSheet, { type VerseSheetRequest } from '~features/study-assistant/VerseSheetSheet'
import { requestAssistantConversation } from '~features/study-assistant/assistantLaunch'
import { bookReflectionContext } from '~features/bookIntroduction/bookReflectionContext'
import { type SheetRef } from '~common/sheet'
import type { Bookmark } from '~common/types'
import { BibleResource, SelectedCode, Verse, VerseIds } from '~common/types'
import { useOpenInNewTab } from '~features/app-switcher/utils/useOpenInNewTab'
import BookmarkModal from '~features/bookmarks/BookmarkModal'
import { useOpenNote } from '~features/notes/useOpenNote'
import AddToStudyModal from '~features/studies/AddToStudyModal'
import { findStudyEditor } from '~features/studies/StudiesDOM/studyEditors'
import { useAddVerseToStudy } from '~features/studies/hooks/useAddVerseToStudy'
import VerseFormatSheet from '~features/studies/VerseFormatSheet'
import CreateEntityRelationModal from '~features/studyRelations/CreateEntityRelationModal'
import { useOpenEntityRelations } from '~features/studyRelations/useOpenEntityRelations'
import { useRelationCount } from '~features/studyRelations/useRelationCount'
import { createAnnotationEndpoint } from '~features/studyRelations/endpoints'
import { useResourceAccess } from '~features/resources/resourceAccess'
import {
  getOfflineResourceQuerySignal,
  useOfflineResourceRegistry,
} from '~features/resources/useOfflineResourceRegistry'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import {
  resourceFailureFromAccessError,
  resourceFailureFromAvailability,
} from '~features/resources/resourceFailure'
import type { BibleReadingAvailability } from '~features/resources/bibleReadingResourceAccess'
import { bibleChapterQueryOptions, loadBibleVerseTexts } from '~features/resources/resourceQueries'
import { resourceQueryKeys } from '~helpers/resourceQueryKeys'
import { createOfflineCopyId } from '~helpers/offlineCopyId'
import { createOfflineCopyDownloadItem } from '~helpers/downloadItemFactory'
import type { CanonicalBibleNote } from '~helpers/canonicalBibleNotes'
import generateUUID from '~helpers/generateUUID'
import getVersesContent from '~helpers/getVersesContent'
import { keepPreviousData, queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { localQueryOptions, staticResourceQueryOptions } from '~helpers/queryOptions'
import {
  getStrongSelectionEntry,
  hasSeveralStrongEntries,
  type StrongSelection,
} from '~helpers/strongSelection'
import { createStrongDetailRoute } from '~features/lexique/strongDetailRoutes'
import useLanguage, { useAppResourceLanguage } from '~helpers/useLanguage'
import { useSheet } from '~helpers/useSheet'
import { toast } from '~helpers/toast'
import { useDownloadItemStatus } from '~helpers/useDownloadQueue'
import verseToReference from '~helpers/verseToReference'
import { chapterToReference } from '~helpers/chapterToReference'
import { usePlanDayStep } from '~features/plans/usePlanDayStep'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { RootState } from '~redux/modules/reducer'
import type { BibleReaderSettings } from './bibleReaderSettings'
import {
  addHighlight,
  isContextualInformationDisplayEnabled,
  removeHighlight,
  type RelationEndpoint,
} from '~redux/modules/user'
import {
  CrossVersionAnnotation,
  makeHighlightsByChapterSelector,
  makeLinksByChapterSelector,
  makeNotesByChapterSelector,
  makeSelectedVerseHighlightColorSelector,
  makeStudyRelationsByChapterSelector,
  makeTaggedVersesInChapterSelector,
  makeWordAnnotationsByChapterSelector,
  makeWordAnnotationsInOtherVersionsSelector,
  selectLinks,
  selectNotes,
  selectRelationCountsByEndpointIdentity,
} from '~redux/selectors/bible'
import {
  makeSelectBookmarkForChapter,
  makeSelectBookmarksInChapter,
} from '~redux/selectors/bookmarks'
import {
  selectDefaultStrongBibleVersionId,
  selectIsLogged,
  selectUserLoginInfo,
} from '~redux/selectors/user'
import type { AppDispatch } from '~redux/store'
import { historyAtom } from '../../state/app'
import {
  activeBibleTabIdAtom,
  bibleDOMHostLayoutsAtom,
  BibleTab,
  getBibleContextDisplayMode,
  getSelectedVersesVersion,
  parallelColumnWidthAtom,
  parallelDisplayModeAtom,
  sharedBibleDOMPropsAtom,
  useBibleTabActions,
  VersionCode,
} from '../../state/tabs'
import BibleSelectionSheet from './BibleSelectionSheet'
import { getLastAnnotationMark } from './annotationWords'
import { selectBibleTabVersion } from '~helpers/bibleTabVersionSelection'
import { BibleDOMWrapper, type BibleDOMDownloadState } from './BibleDOM/BibleDOMWrapper'
import BibleParamsModal from './BibleParamsModal'
import { handleReaderIntent, type Reader } from './readerIntent'
import { useReaderWorld } from './readerIntent/world'
import {
  getDisplayedParallelVerses,
  loadBibleReadingParallelVerses,
  loadBibleReadingRedWords,
} from './bibleReadingChapter'
import { getParallelColumnTextModes } from '~helpers/bibleColumnTextModes'
import BibleTextModeSheets, { type BibleTextModeSheetsHandle } from './BibleTextModeSheets'
import { getColumnTextModeControls } from './columnTextModeControls'
import { getCanonicalChapterPericope } from '~helpers/canonicalBibleHeadings'
import CrossVersionAnnotationsModal from './CrossVersionAnnotationsModal'
import BibleFooter from './footer/BibleFooter'
import { useFollowBibleAudio } from '~features/bible-audio/useFollowBibleAudio'
import { FooterInSheetProvider } from './footer/footerFullScreen'
import {
  getChapterEntityQueryPlan,
  getDisplayedChapterEntityStrongCodes,
} from './chapterEntityQueryPlan'
import { useAnnotationMode, type AnnotationType } from './hooks'
import { useParallelPericopes } from './hooks/useParallelPericopes'
import { getVersesPericopeChapter } from './chapterPericope'
import { getAlignedRowVerseNumber } from './BibleDOM/verseRenderingModel'
import {
  getAlignedVerseKeysOutsideChapter,
  withAlignedColumnHighlights,
  withAlignedColumnWordAnnotations,
} from './parallelVersification'
import { useParallelRedWords } from './hooks/useParallelRedWords'
import { useStableList, useStableValue } from '~helpers/useStableList'
import ResourcesModal from '~features/bible/resources/ResourceModal'
import {
  getSelectedVerseKeys,
  getSelectedVersesBookmarkLocation,
  getSelectedVersesFocusAction,
  getSelectedVersesLinkParams,
  getSelectedVersesRelationEndpoint,
  getSelectedVersesStudyPayload,
  hasSelectedVerses,
  selectAllChapterVerses,
} from './selectedVersesActions'
import { getBibleDOMDestination } from './SharedBibleDOM'
import BibleDOMPortalHost from './BibleDOMPortalHost'
import { shouldUseSharedBibleDOM } from './sharedBibleDOMPlatform'
import { osisToBibleReferenceTarget } from '~helpers/osisReference'
import { getBook } from '~helpers/bibleBookCatalog'
import SnapshotPlaceholder from './SnapshotPlaceholder'
import VerseTagsModal from './VerseTagsModal'
import CanonicalBibleNoteSheet from './CanonicalBibleNoteSheet'
import StrongSelectionSheet from './StrongSelectionSheet'
import {
  getBibleViewerPersonalData,
  getInterlinearReadingVersions,
  shouldHideBibleViewerPersonalData,
} from './bibleViewerPersonalData'
import {
  getStrongSelectionDOMContextKey,
  getStrongSelectionRelationItemsKey,
  getStrongSelectionRenderedContentKey,
  shouldDismissStrongSelectionForViewerState,
} from './strongSelectionLifecycle'
import { getPassageMediaForChapter } from './passageMedia'
import {
  getSelectionAnnotationDeletionImpact,
  requiresSelectionAnnotationDeletionConfirmation,
} from './annotationDeletionImpact'
import { useChapterAccessibilityAnnouncement } from './useChapterAccessibilityAnnouncement'
const EMPTY_PASSAGE_MEDIA = {
  introduction: [],
  isIntroductionStartChapter: false,
  afterVerses: {},
  chapterResources: [],
} satisfies ReturnType<typeof getPassageMediaForChapter>

const EMPTY_VERSES: Verse[] = []

// Module-scope selectors - created once, memoization cache persists across renders
const selectHighlightsByChapter = makeHighlightsByChapterSelector()
const selectNotesByChapter = makeNotesByChapterSelector()
const selectLinksByChapter = makeLinksByChapterSelector()
const selectStudyRelationsByChapter = makeStudyRelationsByChapterSelector()
const selectWordAnnotationsByChapter = makeWordAnnotationsByChapterSelector()
const selectSelectedVerseHighlightColor = makeSelectedVerseHighlightColorSelector()
const selectBookmarksInChapter = makeSelectBookmarksInChapter()
const selectWordAnnotationsInOtherVersions = makeWordAnnotationsInOtherVersionsSelector()
const selectTaggedVersesInChapter = makeTaggedVersesInChapterSelector()

interface BibleViewerProps {
  bibleAtom: PrimitiveAtom<BibleTab>
  settings: BibleReaderSettings
  isFormSheet?: boolean
  isInTab?: boolean
  initialAnnotationId?: string
}

/** « Texte seul »: the same marks without the tags shown beside them. */
const withoutTags = <T extends { tags?: unknown }>(marks: Record<string, T>) =>
  Object.fromEntries(
    Object.entries(marks).map(([key, mark]) => [key, { ...mark, tags: undefined }])
  ) as Record<string, T>

const BibleViewer = ({
  bibleAtom,
  settings,
  isFormSheet,
  isInTab,
  initialAnnotationId,
}: BibleViewerProps) => {
  const rightInset = useRightInsetToClear()
  const leftInset = useLeftInsetToClear()
  const { t } = useTranslation()
  const confirmDeletion = useConfirmDialog()
  const pushRouteOnce = usePushRouteOnce()
  const openEntityRelations = useOpenEntityRelations()
  const openNote = useOpenNote()
  const resources = useResourceAccess()
  const resourceRegistry = useOfflineResourceRegistry()
  const defaultStrongBibleVersionId = useSelector(selectDefaultStrongBibleVersionId)

  const setUnifiedTagsModal = useUnifiedTagsModal()
  const [ownSelectedCode, setSelectedCodeState] = useState<SelectedCode | null>(null)
  const hasReaderColumns = useAtomValue(hasReaderColumnsAtom)
  const pressedWord = useAtomValue(pressedWordAtom)
  const pressWord = useSetAtom(pressWordAtom)
  const followWordBehind = useSetAtom(followWordBehindAtom)
  const bookmarkModalRef = useRef<SheetRef>(null)
  const textModeSheetsRef = useRef<BibleTextModeSheetsHandle>(null)
  const [selectedVerseForBookmark, setSelectedVerseForBookmark] = useState<{
    book: number
    chapter: number
    verse: number
    version: VersionCode
  } | null>(null)
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null)
  const bibleParamsModal = useSheet()
  const resourceModal = useSheet()
  // Selected verses, then the words dragged from them or double tapped: one sheet shows both
  const selectionSheet = useSheet()
  const createRelationModal = useSheet()

  // Annotation mode
  const annotationMode = useAnnotationMode()
  const didOpenInitialAnnotationRef = useRef(false)
  const initialAnnotation = useSelector((state: RootState) =>
    initialAnnotationId ? state.user.bible.wordAnnotations[initialAnnotationId] : undefined
  )
  const selectedAnnotationEndpoint = annotationMode.selectedAnnotation
    ? createAnnotationEndpoint(
        annotationMode.selectedAnnotation.id,
        annotationMode.selectedAnnotation.text
      )
    : null
  const annotationRelationCount = useRelationCount(selectedAnnotationEndpoint)

  // Cross-version annotations modal
  const crossVersionModal = useSheet()
  const [crossVersionModalData, setCrossVersionModalData] = useState<{
    verseKey: string
    versions: CrossVersionAnnotation[]
  } | null>(null)
  const openInNewTab = useOpenInNewTab()

  // Verse tags modal
  const verseTagsModal = useSheet()
  const [verseTagsModalKey, setVerseTagsModalKey] = useState<string | null>(null)
  const canonicalBibleNoteModal = useSheet()
  const [canonicalBibleNote, setCanonicalBibleNote] = useState<CanonicalBibleNote | null>(null)
  const strongSelectionModal = useSheet()
  const strongSelectionModalRef = strongSelectionModal.getRef()
  const [strongSelectionData, setStrongSelectionData] = useState<StrongSelection | null>(null)

  const [createRelationSourceEndpoint, setCreateRelationSourceEndpoint] =
    useState<RelationEndpoint | null>(null)

  // Add to study modal states
  const addToStudyModal = useSheet()
  const verseFormatModal = useSheet()
  const [pendingVerseData, setPendingVerseData] = useState<{
    studyId: string
    verseData: {
      title: string
      content: string
      version: string
      verses: string[]
    }
  } | null>(null)
  const addVerseToStudy = useAddVerseToStudy()

  const lang = useLanguage()
  const resourceLang = useAppResourceLanguage()
  const dispatch = useDispatch<AppDispatch>()
  const isLogged = useSelector(selectIsLogged)
  const [resourceType, onChangeResourceType] = useState<BibleResource>('strong')
  const [resourceModalSelection, setResourceModalSelection] = useState<{
    selectedVersion: VersionCode
    selectedVerses: VerseIds
  } | null>(null)
  const addHistory = useSetAtom(historyAtom)
  const bible = useAtomValue(bibleAtom)
  const parallelColumnWidth = useAtomValue(parallelColumnWidthAtom)
  const parallelDisplayMode = useAtomValue(parallelDisplayModeAtom)
  const actions = useBibleTabActions(bibleAtom)
  const readerWorld = useReaderWorld()
  // A wide screen keeps the controls of the reader visible.
  const keepControlsVisible = useWindowDimensions().width >= 768
  const [ownVerseRequests, setOwnVerseRequests] = useState(0)
  const verseNavigationRequest = ownVerseRequests + (useAtomValue(verseRequestsAtom)[bible.id] ?? 0)

  const {
    data: {
      selectedVersion: version,
      strongMode: tabStrongMode,
      interlinearMode: tabInterlinearMode,
      interlinearLocale,
      selectedBook: book,
      selectedChapter: chapter,
      selectedVerse: verse,
      isSelectionMode,
      focusVerses,
      parallelVersions,
      selectedVerses,
      planPassage,
    },
  } = bible
  // Reading mode: the pages alone on screen, turned by swiping; a tap shows their buttons.
  // Only the active tab's: the web keeps the other tabs' readers mounted, and their buttons and
  // requests (ReadingModeToolbar) belong to the one on screen.
  const isActiveTab = useAtomValue(activeTabIdAtom) == bible.id
  const readingMode = useReaderBookPose() && !isFormSheet && isActiveTab
  const storedReadingModeSettings = useSelector(
    (state: RootState) => state.user.bible.settings.readingMode
  )
  // Reading mode reads its own text settings, the theme kept (readingModeSettings.ts).
  const pageSettings = readingMode
    ? toReadingModeReaderSettings(settings, storedReadingModeSettings)
    : settings
  // Reading mode's « S » button changes the Strong or interlinear display, as the header's does.
  // Reading mode reads one version (BibleDOMWrapper): a parallel tab keeps its « S » there.
  const readingTextModeKind =
    parallelVersions.length && !readingMode
      ? null
      : isInterlinearCapableBibleVersion(version)
        ? ('interlinear' as const)
        : isStrongCapableBibleVersion(version)
          ? ('strong' as const)
          : null
  const readsInterlinear =
    readingTextModeKind === 'interlinear'
      ? isInterlinearModeEnabled(tabInterlinearMode)
      : tabStrongMode === 'reverse-interlinear'
  // Zen (« Texte seul »): the text alone, its Strong and interlinear kept. An interlinear is
  // already the text alone: zen leaves it as it is.
  const zen = Boolean(pageSettings.readingPage?.zen) && !readsInterlinear
  const strongMode = tabStrongMode
  const interlinearMode = tabInterlinearMode
  const setReadingTextMode = useSetAtom(readingTextModeAtom)
  const readingTextModeActive =
    readingTextModeKind === 'interlinear'
      ? isInterlinearModeEnabled(tabInterlinearMode)
      : Boolean(tabStrongMode) && tabStrongMode !== 'hidden'
  useEffect(() => {
    if (!readingMode) return
    setReadingTextMode(
      readingTextModeKind
        ? {
            kind: readingTextModeKind,
            active: readingTextModeActive,
            interlinear: readsInterlinear,
          }
        : null
    )
    return () => setReadingTextMode(null)
  }, [
    readingMode,
    readingTextModeKind,
    readingTextModeActive,
    readsInterlinear,
    setReadingTextMode,
  ])
  // Shared with reading mode's screen, whose native header shows the buttons.
  const [readingControlsShown, setReadingControlsShown] = useAtom(readingControlsShownAtom)
  const readingSettingsSheet = useSheet()
  // The buttons leave the page to annotating.
  useEffect(() => {
    if (readingMode && annotationMode.enabled) setReadingControlsShown(false)
  }, [readingMode, annotationMode.enabled, setReadingControlsShown])
  // The Aa button of reading mode's screen opens the page's settings here. The status bar and the
  // buttons stay: the reader sees the page change under them.
  const readingSettingsRequest = useAtomValue(readingSettingsRequestAtom)
  useEffect(() => {
    if (!readingMode || readingSettingsRequest === 0) return
    readingSettingsSheet.open()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingSettingsRequest])
  const [readingTextModeRequest, setReadingTextModeRequest] = useAtom(readingTextModeRequestAtom)
  useEffect(() => {
    if (!readingMode || readingTextModeRequest === 0 || !readingTextModeKind) return
    // Answered once: a reader mounted later must not open the sheet again
    setReadingTextModeRequest(0)
    setReadingControlsShown(false)
    textModeSheetsRef.current?.open(readingTextModeKind, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingTextModeRequest])
  // Reading mode's book and version buttons open the header's selectors.
  const { openBookSelector, openVersionSelector } = useBookAndVersionSelector()
  const bookIntroductionsAvailable = useBookIntroductionsAvailable()
  const setReadingPassage = useSetAtom(readingPassageAtom)
  const readingReference = isBookIntroduction(bible.data)
    ? `${getReadingBookName(book, version)} · ${t('bookIntroduction.title')}`
    : `${getReadingBookName(book, version)} ${chapter}`
  useEffect(() => {
    if (!readingMode) return
    setReadingPassage({ reference: readingReference, version })
    return () => setReadingPassage(null)
  }, [readingMode, readingReference, version, setReadingPassage])
  const [readingSelectorRequest, setReadingSelectorRequest] = useAtom(readingSelectorRequestAtom)
  useEffect(() => {
    if (!readingMode || !readingSelectorRequest) return
    setReadingSelectorRequest(null)
    setReadingControlsShown(false)
    const data = getDefaultStore().get(bibleAtom).data
    if (readingSelectorRequest.kind === 'book')
      openBookSelector({ actions, data, bookIntroductions: bookIntroductionsAvailable })
    else openVersionSelector({ actions, data })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingSelectorRequest])
  // Parallel reading: verses are selected in one version, whose text every action uses.
  const selectionVersion = getSelectedVersesVersion(bible.data)
  const contextDisplayMode = getBibleContextDisplayMode(bible.data)
  const isContextFocused = contextDisplayMode === 'focused'
  // Plan mode names its passage, and where the reader stands when it spans chapters.
  const planPosition = planPassage && getPlanPassagePosition(planPassage, chapter)
  const planReference = !planPassage
    ? ''
    : focusVerses?.length
      ? verseToReference({ bookNum: book.Numero, chapterNum: chapter, verses: focusVerses })
      : `${chapterToReference(
          `${planPassage.book}|${planPassage.startChapter}${
            planPassage.endChapter > planPassage.startChapter ? `-${planPassage.endChapter}` : ''
          }`
        )}${planPosition ? ` · ${planPosition.current}/${planPosition.total}` : ''}`
  // The way on through the plan day waits for the end of the passage, out of a selection.
  const planDayStep = usePlanDayStep(planPassage?.entity)
  const planDayStepView =
    planDayStep && planPassage && chapter === planPassage.endChapter && !isSelectionMode
      ? {
          kind: planDayStep.kind,
          label: t(planDayStep.kind === 'next' ? 'readingPlans.seeNext' : 'readingPlans.finishDay'),
          title: planDayStep.kind === 'next' ? planDayStep.title : undefined,
        }
      : undefined
  const selectedVersesReference = verseToReference(selectedVerses)
  const { data: coverageData } = useQuery({
    queryKey: resourceQueryKeys.bibleCoverage(version),
    queryFn: () => resources.bibleContent.loadCoverage(version),
    enabled: !!version,
    ...staticResourceQueryOptions,
    ...localQueryOptions,
  })
  // Buttons, swipes and audio all change chapter through these three: plan mode bounds them here.
  const planLocation = { book: book.Numero, chapter }
  // Between two books, the reader goes through the second one's introduction (ADR-0121).
  const bookIntroductions = useBookIntroductionsBetweenBooks()
  const isIntroduction = isBookIntroduction(bible.data)
  const bookIntroductionView = useBookIntroductionView(book, version, isIntroduction)
  const goToPrevAvailableChapter = () => {
    if (canGoToPreviousPlanChapter(planPassage, planLocation))
      actions.goToPrevChapter(coverageData, { bookIntroductions })
  }
  const goToNextAvailableChapter = () => {
    // An introduction always leads on to its first chapter, whatever the plan holds.
    if (isIntroduction || canGoToNextPlanChapter(planPassage, planLocation))
      actions.goToNextChapter(coverageData, { bookIntroductions })
  }
  const goToChapter: typeof actions.goToChapter = target => {
    if (isInPlanPassage(planPassage, { book: target.book.Numero, chapter: target.chapter }))
      actions.goToChapter(target)
  }
  // The tab the audio was started from turns its pages with it, until its reader goes elsewhere.
  useFollowBibleAudio({
    tabId: bible.id,
    enabled: !!isInTab,
    version,
    book,
    chapter,
    planPassage,
    goToChapter,
  })

  const mainChapterRequest = {
    book: book.Numero,
    chapter,
    version,
    strongMode,
    interlinearMode,
    interlinearLocale: interlinearLocale ?? resourceLang,
    interlinearLocaleAutomatic: !interlinearLocale,
  }
  const mainReadingQuery = useQuery({
    ...bibleChapterQueryOptions(mainChapterRequest, resources),
    placeholderData: keepPreviousData,
  })
  const mainResult = mainReadingQuery.data
  const mainChapterData = mainResult?.success ? mainResult.data : undefined
  const chapterAccessibilityKey = `${book.Numero}:${isIntroduction ? 'intro' : chapter}:${version}`
  // A Book introduction is announced as such, once its page shows.
  useChapterAccessibilityAnnouncement({
    announcement: isIntroduction
      ? `${t(book.Nom)}, ${t('bookIntroduction.title')}`
      : t('accessibility.chapterLoaded', {
          book: t(book.Nom),
          chapter,
          version,
        }),
    locationKey: chapterAccessibilityKey,
    ready: isIntroduction
      ? !!bookIntroductionView && bookIntroductionView.status !== 'loading'
      : !mainReadingQuery.isPlaceholderData && Boolean(mainChapterData),
  })

  const verses = mainChapterData?.verses ?? EMPTY_VERSES
  const usesCanonicalPresentation = mainChapterData?.presentation === 'canonical'
  const legacyPericopeQuery = useQuery({
    queryKey: resourceQueryKeys.biblePericope(version),
    queryFn: () => resources.bibleReading.loadPericope(version),
    enabled: Boolean(
      mainResult?.success && mainResult.data && !usesCanonicalPresentation && !isIntroduction
    ),
    staleTime: Infinity,
    ...localQueryOptions,
  })
  const pericope =
    mainResult?.success && mainResult.data && usesCanonicalPresentation
      ? getCanonicalChapterPericope(mainResult.data.verses)
      : (legacyPericopeQuery.data ?? null)
  const isLoading = mainReadingQuery.isFetching
  const resultError = mainResult?.success === false ? mainResult.error : undefined
  const error: BibleError | null = resultError
    ? resultError
    : mainReadingQuery.error
      ? mainReadingQuery.error instanceof BibleLoadingError
        ? {
            type: mainReadingQuery.error.type,
            version: mainReadingQuery.error.version,
            book: mainReadingQuery.error.book,
            chapter: mainReadingQuery.error.chapter,
            message: mainReadingQuery.error.message,
          }
        : {
            type: 'UNKNOWN_ERROR',
            version,
            book: book.Numero,
            chapter,
            message:
              mainReadingQuery.error instanceof Error
                ? mainReadingQuery.error.message
                : 'Unknown error',
          }
      : null

  const extrasRequest = {
    book: book.Numero,
    chapter,
    version,
    strongMode,
    interlinearMode,
    interlinearLocale: interlinearLocale ?? resourceLang,
    interlinearLocaleAutomatic: !interlinearLocale,
    presentation: mainChapterData?.presentation,
  }
  // Parallel reading: each version loads with its own Strong and interlinear modes.
  const parallelColumns = getParallelColumnTextModes(bible.data)
  // Interlinear presentations hold no personal Bible data, column by column (ADR-0030).
  const viewerColumns = [{ version, strongMode, interlinearMode }, ...parallelColumns]
  const hidePersonalBibleData = shouldHideBibleViewerPersonalData(viewerColumns)
  // Reading mode's bookmark button: the chapter's bookmark, opened in its sheet here. A Book
  // introduction is no chapter and takes none (ADR-0121).
  const chapterBookmarkModalRef = useRef<SheetRef>(null)
  const selectBookmarkForChapter = useMemo(makeSelectBookmarkForChapter, [])
  const chapterBookmark = useSelector((state: RootState) =>
    selectBookmarkForChapter(state, book.Numero, chapter)
  )
  const setReadingBookmark = useSetAtom(readingBookmarkAtom)
  const readingBookmarkAvailable = !isIntroduction && !hidePersonalBibleData
  const readingBookmarkColor = readingBookmarkAvailable ? chapterBookmark?.color : undefined
  useEffect(() => {
    if (!readingMode) return
    setReadingBookmark({ available: readingBookmarkAvailable, color: readingBookmarkColor })
    return () => setReadingBookmark({ available: false })
  }, [readingMode, readingBookmarkAvailable, readingBookmarkColor, setReadingBookmark])
  const [readingBookmarkRequest, setReadingBookmarkRequest] = useAtom(readingBookmarkRequestAtom)
  useEffect(() => {
    if (!readingMode || readingBookmarkRequest === 0) return
    // Answered once: a reader mounted later must not open the sheet again
    setReadingBookmarkRequest(0)
    if (!readingBookmarkAvailable) return
    setReadingControlsShown(false)
    chapterBookmarkModalRef.current?.present()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingBookmarkRequest])
  // Reading mode's listen button: the footer's play button, which reading mode leaves off.
  const listen = useListenToShownPassage({
    bibleAtom,
    book,
    chapter,
    version,
    isInTab: !!isInTab,
    opensPlayer: false,
  })
  const setReadingListen = useSetAtom(readingListenAtom)
  const readingListenPlaying = listen.isPlaying || listen.isLoading
  useEffect(() => {
    if (!readingMode) return
    setReadingListen({ available: !isIntroduction, playing: readingListenPlaying })
    return () => setReadingListen({ available: false, playing: false })
  }, [readingMode, isIntroduction, readingListenPlaying, setReadingListen])
  const [readingListenRequest, setReadingListenRequest] = useAtom(readingListenRequestAtom)
  useEffect(() => {
    if (!readingMode || readingListenRequest === 0) return
    setReadingListenRequest(0)
    if (isIntroduction) return
    setReadingControlsShown(false)
    listen.onPlay()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingListenRequest])
  const interlinearReadingVersions = getInterlinearReadingVersions(viewerColumns)
  // A Book introduction keeps chapter 1's text ready for « Commencer », and nothing more: what
  // the chapter shows around its text (Strong spans, characters, commentaries, red words,
  // pericopes, parallel columns) waits until the chapter itself is open (ADR-0121).
  const extrasEnabled =
    Boolean(mainResult?.success && mainResult.data) &&
    !mainReadingQuery.isPlaceholderData &&
    !isIntroduction
  const contextualInformationDisplay = isContextualInformationDisplayEnabled(
    settings.contextualInformationDisplay
  )
  // The parallel versions load once the main one is shown, so that it shows as soon as it can
  const parallelReadingQuery = useQuery({
    queryKey: resourceQueryKeys.bibleParallel({
      book: book.Numero,
      chapter,
      mainVersion: version,
      columns: parallelColumns,
      defaultInterlinearLocale: resourceLang,
    }),
    queryFn: () =>
      loadBibleReadingParallelVerses(
        {
          book: book.Numero,
          chapter,
          mainVersion: version,
          parallelColumns,
          defaultInterlinearLocale: resourceLang,
        },
        resources
      ),
    enabled: extrasEnabled,
    staleTime: Infinity,
    // While the main version still shows the previous chapter, so do its parallel versions
    placeholderData: keepPreviousData,
    ...localQueryOptions,
  })
  // The reader is parallel from its first frame: columns not loaded for this chapter wait
  // in placeholders. Everything else only works on the columns that hold this chapter.
  const nextDisplayedParallelVerses = getDisplayedParallelVerses({
    columns: parallelColumns,
    loadedVerses: parallelReadingQuery.data,
    isLoadedForChapter:
      !parallelReadingQuery.isPlaceholderData && !mainReadingQuery.isPlaceholderData,
    mainVerses: verses,
  })
  // The same lists while the same columns hold the same data: they are not sent to the reader again
  const displayedParallelVersesKey = JSON.stringify([
    parallelReadingQuery.dataUpdatedAt,
    parallelReadingQuery.isPlaceholderData,
    nextDisplayedParallelVerses.map(parallel => [
      parallel.id,
      parallel.interlinearMode,
      Boolean(parallel.isLoading),
    ]),
  ])
  const displayedParallelVerses = useStableValue(
    nextDisplayedParallelVerses,
    displayedParallelVersesKey
  )
  const parallelVerses = useStableValue(
    nextDisplayedParallelVerses.filter(parallel => !parallel.isLoading),
    displayedParallelVersesKey
  )
  const redWordsAvailabilityQuery = useQuery({
    queryKey: [
      ...resourceQueryKeys.bibleRedWords(version),
      'availability',
      getOfflineResourceQuerySignal(resourceRegistry, {
        kind: 'bible-red-words',
        versionId: version,
      }),
    ],
    queryFn: () =>
      resources.bibleReading.getRedWordsAvailability?.(version) ??
      Promise.resolve({ status: 'available' as const }),
    enabled: extrasEnabled && settings.redWordsDisplay && !usesCanonicalPresentation,
    networkMode: 'always',
  })
  const redWordsQuery = useQuery({
    queryKey: resourceQueryKeys.bibleRedWords(version),
    queryFn: () => loadBibleReadingRedWords(extrasRequest, resources),
    enabled:
      extrasEnabled &&
      settings.redWordsDisplay &&
      !usesCanonicalPresentation &&
      redWordsAvailabilityQuery.data?.status === 'available',
    staleTime: Infinity,
    ...localQueryOptions,
  })
  // Canonical chapters carry their own red words; ignore results cached for a legacy copy.
  const redWords = usesCanonicalPresentation ? null : (redWordsQuery.data ?? null)
  const parallelPericopeChapters = useParallelPericopes({
    parallelVerses,
    enabled: extrasEnabled,
    resources,
  })
  const parallelRedWords = useParallelRedWords({
    parallelVerses,
    request: mainChapterRequest,
    enabled: extrasEnabled && settings.redWordsDisplay,
    resources,
    resourceRegistry,
  })
  const readingCommentaries = getInlineCommentaryResources(
    settings.inlineCommentaries,
    settings.commentarySelection,
    settings.inlineCommentariesEnabled
  )
  const inlineCommentaryQuery = useQuery({
    queryKey: [
      'inline-commentary-index',
      book.Numero,
      chapter,
      readingCommentaries,
      readingCommentaries.map(resource =>
        getOfflineResourceQuerySignal(resourceRegistry, {
          kind: 'commentary',
          ...resource,
        })
      ),
      // The sections come back in the reader's numbering.
      bibleVersification(version) ?? null,
    ],
    queryFn: () =>
      loadReaderInlineCommentaries(
        { version, book: book.Numero, chapter },
        readingCommentaries,
        resources.commentaryReading.loadIndex
      ),
    enabled: extrasEnabled && readingCommentaries.length > 0,
    staleTime: 5 * 60 * 1000,
    retry: false,
    networkMode: 'always',
  })
  const inlinePlacement = placeInlineCommentaries(
    inlineCommentaryQuery.data?.indexes ?? [],
    isContextFocused && focusVerses?.length
      ? focusVerses.map(Number)
      : verses.map(verse => Number(verse.Verset)),
    isContextFocused
  )
  const labelInlineChip = (
    chip: import('~features/commentaries/inlineCommentaryPlacement').InlineCommentaryChip
  ) => {
    const entry = getCommentaryByPublicationId(chip.resourceId, chip.language)
    const name = entry?.shortName ?? chip.resourceId
    const mixedLanguages = readingCommentaries.some(
      resource =>
        resource.language !== chip.language &&
        getCommentaryByPublicationId(resource.resourceId, resource.language)?.shortName === name
    )
    return {
      ...summarizeInlineCommentaryChip(chip),
      author: entry?.author ?? name,
      label: mixedLanguages ? `${name} · ${chip.language.toUpperCase()}` : name,
    }
  }
  const inlineCommentaries = {
    introduction: inlinePlacement.introduction.map(labelInlineChip),
    afterVerses: Object.fromEntries(
      Object.entries(inlinePlacement.afterVerses).map(([verse, chips]) => [
        verse,
        chips.map(labelInlineChip),
      ])
    ),
  }

  const redWordsUnavailable =
    !usesCanonicalPresentation && redWordsAvailabilityQuery.data?.status === 'unavailable'
      ? (redWordsAvailabilityQuery.data as Extract<
          BibleReadingAvailability,
          { status: 'unavailable' }
        >)
      : undefined
  const redWordsFailureIsTemporary =
    !usesCanonicalPresentation && (redWordsAvailabilityQuery.isError || redWordsQuery.isError)
  const displayedChapterEntityStrongCodes = getDisplayedChapterEntityStrongCodes(verses)
  const chapterStrongCodeSourcePlan = getChapterEntityQueryPlan({
    chapterReady: extrasEnabled,
    chapterKind: mainChapterData?.kind,
    contextualInformationDisplay,
    displayedStrongCodes: displayedChapterEntityStrongCodes,
    isContextFocused,
    strongCodesQueryFetched: false,
  })
  const chapterStrongCodesQuery = useQuery({
    queryKey: resourceQueryKeys.strongBibleChapterCodes({
      currentVersionId: version,
      defaultVersionId: defaultStrongBibleVersionId,
      book: book.Numero,
      chapter,
      expectedTextRevision: mainChapterData?.textRevision,
      expectedTextSha256: mainChapterData?.textSha256,
    }),
    queryFn: () =>
      resources.strongBible.loadChapterCodes({
        currentVersionId: version,
        defaultVersionId: defaultStrongBibleVersionId,
        book: book.Numero,
        chapter,
        expectedTextRevision: mainChapterData?.textRevision,
        expectedTextSha256: mainChapterData?.textSha256,
      }),
    enabled: chapterStrongCodeSourcePlan.shouldLoadStrongCodes,
    staleTime: Infinity,
    ...localQueryOptions,
  })
  const chapterEntityQueryPlan = getChapterEntityQueryPlan({
    chapterReady: extrasEnabled,
    chapterKind: mainChapterData?.kind,
    contextualInformationDisplay,
    displayedStrongCodes: displayedChapterEntityStrongCodes,
    isContextFocused,
    loadedStrongCodes:
      chapterStrongCodesQuery.data?.status === 'available'
        ? chapterStrongCodesQuery.data.codes
        : undefined,
    strongCodesQueryFetched: chapterStrongCodesQuery.isFetched,
  })
  const chapterEntityStrongCodes = chapterEntityQueryPlan.codes
  const chapterEntityAvailabilityQuery = useQuery({
    queryKey: resourceQueryKeys.strongLexiconAvailability('entities'),
    queryFn: () => resources.strongLexicon.getModuleAvailability('entities'),
    enabled: chapterEntityQueryPlan.shouldCheckAvailability,
    networkMode: 'always',
    staleTime: Infinity,
  })
  const chapterEntityDownload = useDownloadItemStatus(
    createOfflineCopyId({ kind: 'strong-lexicon-module', moduleId: 'entities' })
  )
  const chapterEntityDownloadState: BibleDOMDownloadState = {
    status: chapterEntityDownload?.status,
    progress: chapterEntityDownload
      ? chapterEntityDownload.status === 'inserting'
        ? 0.8 + chapterEntityDownload.insertProgress * 0.2
        : chapterEntityDownload.downloadProgress * 0.8
      : 0,
    error: chapterEntityDownload?.error,
  }
  const refetchChapterEntityAvailability = useEffectEvent(() => {
    void chapterEntityAvailabilityQuery.refetch()
  })
  useEffect(() => {
    if (chapterEntityDownload?.status === 'completed') refetchChapterEntityAvailability()
  }, [chapterEntityDownload?.status])
  const chapterEntityModuleStatus =
    contextualInformationDisplay && !isContextFocused
      ? (chapterEntityAvailabilityQuery.data?.status ?? null)
      : null
  // Loaded for the end of the chapter, or for the study of a verse in focus, which names its own.
  const chapterEntitiesAvailable =
    (contextualInformationDisplay || isContextFocused) &&
    chapterEntityAvailabilityQuery.data?.status === 'available'
  const chapterEntitiesQuery = useQuery({
    queryKey: [
      ...resourceQueryKeys.strongLexiconChapterEntities({
        language: resourceLang,
        book: book.Numero,
        chapter,
        strongCodes: chapterEntityStrongCodes,
      }),
      // The entities' verses come back in the reader's numbering.
      bibleVersification(version) ?? null,
    ],
    // The publication numbers verses as the KJV: LSG Malachi 3:23 is read in its Malachi 4.
    queryFn: () =>
      loadReaderChapterEntities({ version, book: book.Numero, chapter }, entityChapter =>
        resources.strongLexicon.loadChapterEntities(
          book.Numero,
          entityChapter,
          resourceLang,
          chapterEntityStrongCodes
        )
      ),
    enabled: chapterEntitiesAvailable && chapterEntityQueryPlan.shouldLoadEntities,
    staleTime: Infinity,
    ...localQueryOptions,
  })
  const chapterEntities = chapterEntitiesQuery.data ?? []
  const chapterEntitiesLoaded = chapterEntitiesQuery.isSuccess
  // The web view cannot read the device's catalog: it gets the address of the chapter's pictures,
  // the stage of an entity when one covers this chapter, from the offline pack when the device holds
  // it (ADR-0089). The development web view, served by Metro over HTTP, cannot read local files.
  const portraitCatalog = useEntityPortraitCatalog()
  const localPortraitHashes = useEntityPortraitLocalHashes()
  const chapterEntityPortraits = Object.fromEntries(
    chapterEntities.flatMap(entity => {
      const entry = portraitCatalog?.entities[entity.uniqueName]
      if (!entry) return []
      const hash = getEntityChapterPortraitHash(entry, book.Numero, chapter)
      return [
        [
          entity.uniqueName,
          !__DEV__ && localPortraitHashes.has(hash)
            ? getEntityPortraitLocalUri(hash, 'w256')
            : getEntityPortraitUri(entity.uniqueName, hash),
        ],
      ]
    })
  )

  // The painted characters whose card the reader has not collected wear a dot (ADR-0090).
  const cardCatalog = useCardCatalog()
  const collectedCards = useSelector((state: RootState) => state.cards.collected)
  const cardCollection = useCardCollectionEnabled()
  const chapterNewCards =
    cardCollection && cardCatalog
      ? getChapterNewCards({
          uniqueNames: chapterEntities.map(entity => entity.uniqueName),
          portraits: portraitCatalog,
          cardIds: new Set(cardCatalog.cards.map(card => card.id)),
          collected: collectedCards,
          book: book.Numero,
          chapter,
        })
      : {}

  const activeBibleTabId = useAtomValue(activeBibleTabIdAtom)
  const isTabShown = useAtomValue(visibleTabIdsAtom).includes(bible.id)
  // Under a verse in focus the reader gathers its study, one verse at a time (ADR-0088).
  const [studiedVerse, setStudiedVerse] = useState<number | null>(null)
  const studyVerses = [...new Set((focusVerses ?? []).map(Number))].sort(
    (left, right) => left - right
  )
  const currentStudyVerse =
    studiedVerse !== null && studyVerses.includes(studiedVerse) ? studiedVerse : studyVerses[0]
  const studyVerseKey = `${book.Numero}-${chapter}-${currentStudyVerse}`
  const focusStudy = useFocusVerseStudy({
    // Only the reader on screen reads it: a tab kept in the background waits to be shown. A
    // reader opened by a route, like a cross reference on the web or Android, is always shown.
    enabled:
      isContextFocused &&
      currentStudyVerse !== undefined &&
      !planPassage &&
      (isFormSheet || !isInTab || isTabShown),
    verseKey: studyVerseKey,
    studyVerses,
    version,
  })
  // Strobi's sheet covers the whole focus, from its first to its last verse (2026-11-28): the
  // door shows for whoever sees the assistant, when the passage fits a sheet.
  const { id: accountId } = useSelector(selectUserLoginInfo)
  const assistantShown = useAssistantAccessible(accountId)
  const focusVerseKeys = studyVerses.map(verse => `${book.Numero}-${chapter}-${verse}`)
  const sheetRange =
    assistantShown && focusVerseKeys.length ? verseSheetRange(focusVerseKeys, version) : undefined
  const [verseSheetRequest, setVerseSheetRequest] = useState<VerseSheetRequest | null>(null)
  // What is stored for the passage is asked once the reader lingers on it (a read, no writing),
  // not for every verse run through: a stored sheet then shows at once. The tap opens the sheet
  // without waiting, which asks for itself what a quick tap has not asked yet.
  const sheetLanguage = verseSheetLanguage(lang)
  const sheetPeek = (range: NonNullable<typeof sheetRange>) =>
    queryOptions({
      queryKey: verseSheetQueryKey(range, sheetLanguage),
      queryFn: ({ signal }) => fetchVerseSheet(range, sheetLanguage, signal, { peek: true }),
      staleTime: query => verseSheetStaleTime(query.state.data),
      retry: false,
      refetchOnWindowFocus: false,
    })
  const sheetLingered = useLingered(
    sheetRange && focusStudy ? verseSheetQueryKey(sheetRange, sheetLanguage).join(':') : undefined
  )
  useQuery({
    ...sheetPeek(sheetRange ?? { book: 1, chapter: 1, start: 1, end: 1 }),
    enabled: Boolean(sheetRange && focusStudy) && sheetLingered,
  })
  // The sheet decides, in its loading state: the sheet, its writing, or the paywall.
  const openVerseSheet = (range: NonNullable<typeof sheetRange>) => {
    setVerseSheetRequest({
      document: { kind: 'verse', range },
      verseKeys: focusVerseKeys,
      version,
      reference: verseToReference(focusVerseKeys),
    })
  }
  // Strobi's introduction of the chapter read (2026-11-29): the button heads the chapter for
  // whoever sees the assistant; the chapter is found in `org`, which every Bible's shares.
  const introTarget = assistantShown ? introChapter(book.Numero, chapter, version) : undefined
  const openChapterIntro = (target: IntroChapter) => {
    const last = lastVerseOfChapter(bibleVersification(version) ?? 'org', book.Numero, chapter) ?? 1
    setVerseSheetRequest({
      document: { kind: 'chapter', target, book: book.Numero, chapter },
      verseKeys: Array.from(
        { length: last },
        (_, index) => `${book.Numero}-${chapter}-${index + 1}`
      ),
      version,
      reference: `${t(book.Nom)} ${chapter}`,
    })
  }
  const focusStudyTranslations = focusStudy && {
    ...(sheetRange
      ? {
          strobiSheet: t('verseSheet.offer', { count: studyVerses.length }),
        }
      : {}),
    title: t('bible.focusStudy.title', { reference: verseToReference([studyVerseKey]) }),
    versions: t('bible.focusStudy.versions'),
    compareAll: t('bible.focusStudy.compareAll'),
    chooseVersions: t('bible.focusStudy.chooseVersions'),
    words: t('bible.focusStudy.words'),
    entities: t('bible.focusStudy.entities'),
    wordsAll: t(
      focusStudy.wordCount === 1
        ? 'bible.focusStudy.wordsAll_one'
        : 'bible.focusStudy.wordsAll_other',
      { count: focusStudy.wordCount }
    ),
    references: t('bible.focusStudy.references'),
    referencesAll: t(
      focusStudy.referenceCount === 1
        ? 'bible.focusStudy.referencesAll_one'
        : 'bible.focusStudy.referencesAll_other',
      { count: focusStudy.referenceCount }
    ),
    commentaries: t('bible.focusStudy.commentaries'),
    commentariesAll: t(
      focusStudy.commentaryCount === 1
        ? 'bible.focusStudy.commentariesAll_one'
        : 'bible.focusStudy.commentariesAll_other',
      { count: focusStudy.commentaryCount }
    ),
    topics: t('bible.focusStudy.topics'),
    dictionary: t('bible.focusStudy.dictionary'),
    studyVerse: t('bible.focusStudy.studyVerse'),
    previousVerse: t('bible.focusStudy.previousVerse'),
    nextVerse: t('bible.focusStudy.nextVerse'),
  }
  // Shared Bible DOM: detect if this tab is the active Bible tab
  const setSharedProps = useSetAtom(sharedBibleDOMPropsAtom)
  const setBibleDOMHostLayouts = useSetAtom(bibleDOMHostLayoutsAtom)
  const isActiveBibleTab = !isFormSheet && activeBibleTabId === bible.id
  const useSharedDOM = shouldUseSharedBibleDOM(Platform.OS, isInTab)
  const domLayerZIndex = Platform.OS === 'web' ? 0 : -1
  const strongSelectionRenderedContentKey = getStrongSelectionRenderedContentKey(
    verses,
    parallelVerses
  )

  // Displayed values - updated only when verses are loaded to keep annotations in sync
  const [displayedBook, setDisplayedBook] = useState(book.Numero)
  const [displayedChapter, setDisplayedChapter] = useState(chapter)
  const [displayedVersion, setDisplayedVersion] = useState(version)
  // Every version on screen, the main one first: personal data is read for all of them.
  const displayedVersions = useStableList([
    displayedVersion,
    ...displayedParallelVerses.map(parallel => parallel.id),
  ])
  const chapterPassageMedia = contextualInformationDisplay
    ? getPassageMediaForChapter({
        book: displayedBook,
        chapter: displayedChapter,
        language: lang,
      })
    : EMPTY_PASSAGE_MEDIA
  // The overviews of a book open its introduction: its first chapter keeps them small (ADR-0121).
  const passageMedia = keepsBookOverviewsSmall({
    bookIntroductions,
    book: displayedBook,
    chapter: displayedChapter,
  })
    ? { ...chapterPassageMedia, isIntroductionStartChapter: false }
    : chapterPassageMedia

  // Handler for exiting annotation mode
  const handleExitAnnotationMode = useCallback(() => {
    // exitMode will auto-save pending annotations
    annotationMode.exitMode()
  }, [annotationMode])

  useEffect(() => {
    if (
      didOpenInitialAnnotationRef.current ||
      !initialAnnotationId ||
      !initialAnnotation ||
      ![version, ...parallelVersions].includes(initialAnnotation.version) ||
      hidePersonalBibleData
    ) {
      return
    }

    didOpenInitialAnnotationRef.current = true
    annotationMode.enterMode(initialAnnotation.version)
    annotationMode.handleAnnotationSelected(initialAnnotationId)
  }, [
    annotationMode,
    hidePersonalBibleData,
    initialAnnotation,
    initialAnnotationId,
    parallelVersions,
    version,
  ])

  const clearHiddenPersonalBibleState = useEffectEvent(() => {
    if (hasSelectedVerses(selectedVerses)) {
      actions.clearSelectedVerses()
    }
    if (annotationMode.enabled) {
      annotationMode.exitMode()
    }
  })

  // A selection or an annotation session ends when its column turns to an interlinear presentation.
  const isPersonalStateInInterlinearColumn =
    (hasSelectedVerses(selectedVerses) && interlinearReadingVersions.includes(selectionVersion)) ||
    (annotationMode.enabled &&
      Boolean(annotationMode.version) &&
      interlinearReadingVersions.includes(annotationMode.version!))
  const shouldClearPersonalBibleState = hidePersonalBibleData || isPersonalStateInInterlinearColumn
  useEffect(() => {
    if (shouldClearPersonalBibleState) clearHiddenPersonalBibleState()
  }, [shouldClearPersonalBibleState])

  // Handler for opening annotation note modal
  const handleAnnotationNotePress = useCallback(() => {
    if (!annotationMode.selectedAnnotation) return
    const noteId = `annotation:${annotationMode.selectedAnnotation.id}`
    openNote({ noteId })
  }, [annotationMode.selectedAnnotation, openNote])

  // Handler for opening annotation tags modal
  const handleAnnotationTagsPress = useCallback(() => {
    if (!annotationMode.selectedAnnotation) return
    setUnifiedTagsModal({
      mode: 'select',
      title: annotationMode.selectedAnnotation.text,
      id: annotationMode.selectedAnnotation.id,
      entity: 'wordAnnotations',
    })
  }, [annotationMode.selectedAnnotation, setUnifiedTagsModal])

  const handleAnnotationRelationsPress = () => {
    if (!selectedAnnotationEndpoint) return
    openEntityRelations(selectedAnnotationEndpoint)
  }

  // Handler for deleting annotation with confirmation if it has a note or tags
  const handleDeleteAnnotation = useCallback(() => {
    if (!annotationMode.selectedAnnotation) return

    const hasNote = !!annotationMode.selectedAnnotation.noteId
    const hasTags = Object.keys(annotationMode.selectedAnnotation.tags || {}).length > 0
    const hasRelations = annotationRelationCount > 0

    if (hasNote || hasTags || hasRelations) {
      const warnings = []
      if (hasNote) warnings.push(t('une note'))
      if (hasTags) warnings.push(t('des tags'))
      if (hasRelations) warnings.push(t('des relations'))

      void confirmDeletion({
        title: t('Attention'),
        message: t('Cette annotation a {{items}} associé(s). Voulez-vous vraiment la supprimer ?', {
          items: warnings.join(' ' + t('et') + ' '),
        }),
        cancelLabel: t('Non'),
        confirmLabel: t('Oui'),
        destructive: true,
      }).then(confirmed => {
        if (!confirmed) return
        annotationMode.deleteSelectedAnnotation()
      })
    } else {
      annotationMode.deleteSelectedAnnotation()
    }
  }, [annotationMode, annotationRelationCount, t, confirmDeletion])

  const selectionVerses =
    parallelVerses.find(parallel => parallel.id === selectionVersion)?.verses ?? verses
  const selectAllVerses = () => {
    actions.selectAllVerses(selectAllChapterVerses(selectionVerses))
  }

  // The selection sheet is up while verses are selected or words annotated. Going from one to the
  // other keeps it up: only its content changes.
  const isAnnotating = annotationMode.enabled && !hidePersonalBibleData
  // A sheet route opened from the selection (a Strong page, a note) stays in front of it. The
  // reader is rebuilt when the window crosses the wide layout's width (rotating or folding an
  // iPhone Duo): its selection sheet then waits for that route to close rather than coming up
  // over it.
  const pathname = usePathname()
  // Reading mode's screen carries this same reader (teleported there): it covers nothing. Neither
  // does the side panel beside the Tabs of the web workspace.
  const sheetRouteAbove =
    !isFormSheet && !hasReaderColumns && pathname !== '/' && pathname !== '/reading'
  useEffect(() => {
    if ((!hidePersonalBibleData && hasSelectedVerses(selectedVerses)) || isAnnotating) {
      if (!sheetRouteAbove) selectionSheet.open()
    } else {
      selectionSheet.close()
    }
  }, [selectedVerses, isAnnotating, hidePersonalBibleData, selectionSheet, sheetRouteAbove])

  // Use displayed values for selectors to keep annotations in sync with verses
  const highlightsInChapter = useSelector((state: RootState) =>
    selectHighlightsByChapter(state, displayedBook, displayedChapter)
  )
  const allHighlights = useSelector((state: RootState) => state.user.bible.highlights)
  // An aligned parallel column can show verses of another chapter (KJV Malachi 4:1 beside LSG
  // 3:19): their personal data comes with the chapter's
  const alignedVerseKeysOutsideChapter = getAlignedVerseKeysOutsideChapter(
    parallelVerses,
    displayedBook,
    displayedChapter
  )
  const highlightedVersesByChapter = withAlignedColumnHighlights(
    highlightsInChapter,
    allHighlights,
    alignedVerseKeysOutsideChapter
  )

  const notesByChapter = useSelector((state: RootState) =>
    selectNotesByChapter(state, displayedBook, displayedChapter)
  )
  const allNotes = useSelector(selectNotes)

  const linksByChapter = useSelector((state: RootState) =>
    selectLinksByChapter(state, displayedBook, displayedChapter)
  )
  const allLinks = useSelector(selectLinks)

  const studyRelationsByChapter = useSelector((state: RootState) =>
    selectStudyRelationsByChapter(state, displayedBook, displayedChapter, displayedVersions)
  )
  const strongSelectionDOMContextKey = getStrongSelectionDOMContextKey({
    version,
    book: book.Numero,
    chapter,
    strongMode,
    interlinearMode,
    interlinearLocale: interlinearLocale ?? resourceLang,
    parallelVersions,
    parallelTextModes: parallelColumns,
    focusVerses,
    contextDisplayMode,
    renderedContentKey: strongSelectionRenderedContentKey,
    relationItemsKey: getStrongSelectionRelationItemsKey(studyRelationsByChapter),
    annotationModeEnabled: annotationMode.enabled,
    strongRelationItemsVisible:
      (settings.relationsDisplay || 'inline') === 'inline' && !isSelectionMode,
  })
  const previousStrongSelectionDOMContextKey = usePrevious(strongSelectionDOMContextKey)

  const wordAnnotationsInChapter = useSelector((state: RootState) =>
    selectWordAnnotationsByChapter(state, displayedBook, displayedChapter, displayedVersions)
  )
  const allWordAnnotations = useSelector((state: RootState) => state.user.bible.wordAnnotations)
  const wordAnnotationsByChapter = withAlignedColumnWordAnnotations(
    wordAnnotationsInChapter,
    allWordAnnotations,
    alignedVerseKeysOutsideChapter
  )
  const relationCountsByEndpointIdentity = useSelector(selectRelationCountsByEndpointIdentity)

  const confirmSelectionAnnotationDeletion = (onConfirm: () => void) => {
    const annotatedVersion = annotationMode.selection?.version ?? annotationMode.version
    if (!annotationMode.selection || !annotatedVersion) return

    const impact = getSelectionAnnotationDeletionImpact({
      wordAnnotations: wordAnnotationsByChapter,
      version: annotatedVersion,
      start: annotationMode.selection.start,
      end: annotationMode.selection.end,
      relationCountsByEndpointIdentity,
    })

    if (!requiresSelectionAnnotationDeletionConfirmation(impact)) {
      onConfirm()
      return
    }

    const warnings = []
    if (impact.hasNote) warnings.push(t('une note'))
    if (impact.hasTags) warnings.push(t('des tags'))
    if (impact.hasRelations) warnings.push(t('des relations'))

    const annotationWarning =
      impact.annotationCount === 1
        ? t('annotation.selectionDeletion.single')
        : t('annotation.selectionDeletion.multiple', {
            count: impact.annotationCount,
          })

    const associatedItemsWarning =
      warnings.length > 0
        ? t('annotation.selectionDeletion.associatedItems', {
            items: warnings.join(' ' + t('et') + ' '),
          })
        : null

    const message = [
      annotationWarning,
      associatedItemsWarning,
      t('annotation.selectionDeletion.confirm'),
    ]
      .filter(Boolean)
      .join('\n\n')

    void confirmDeletion({
      title: t('Attention'),
      message: message,
      cancelLabel: t('Non'),
      confirmLabel: t('Oui'),
      destructive: true,
    }).then(confirmed => {
      if (confirmed) return onConfirm()
    })
  }

  const handleEraseAnnotations = () => {
    confirmSelectionAnnotationDeletion(annotationMode.eraseSelection)
  }

  const handleApplyAnnotation = (color: string, type: AnnotationType) => {
    confirmSelectionAnnotationDeletion(() => annotationMode.applyAnnotation(color, type))
  }

  // A note, tags or relations asked for words not annotated yet annotate them with the last mark
  const reduxStore = useStore<RootState>()
  const handleAnnotateWords = () => {
    const { color, type } = getLastAnnotationMark(
      reduxStore.getState().user.bible.wordAnnotations ?? {}
    )
    handleApplyAnnotation(color, type)
  }

  // Studying the words: their verses come in focus, where their study gathers, and the annotation
  // session ends so that it shows.
  const handleFocusAnnotatedVerses = (verseKeys: string[]) => {
    // Focus is in main verses: an aligned column's verse stands for the row it is shown in
    const verseNumbers = verseKeys.map(
      verseKey =>
        getAlignedRowVerseNumber(parallelVerses, annotationMode.version, verseKey) ??
        Number(verseKey.split('-')[2])
    )
    if (verseNumbers.some(verse => (focusVerses ?? []).map(Number).includes(verse))) {
      actions.clearFocusVerses()
      return
    }
    handleExitAnnotationMode()
    actions.pinVerses(verseNumbers)
  }
  const annotatedVerses =
    annotationMode.version === version
      ? verses
      : (parallelVerses.find(parallel => parallel.id === annotationMode.version)?.verses ?? verses)

  const selectedVerseHighlightColor = useSelector((state: RootState) =>
    selectSelectedVerseHighlightColor(state, selectedVerses)
  )

  const bookmarkedVerses = useSelector((state: RootState) =>
    selectBookmarksInChapter(state, displayedBook, displayedChapter)
  )

  const wordAnnotationsInOtherVersions = useSelector((state: RootState) =>
    selectWordAnnotationsInOtherVersions(state, displayedBook, displayedChapter, displayedVersions)
  )

  const taggedVersesData = useSelector((state: RootState) =>
    selectTaggedVersesInChapter(state, displayedBook, displayedChapter, displayedVersions)
  )
  const taggedVersesInChapter = taggedVersesData.counts
  const versesWithNonHighlightTags = taggedVersesData.hasNonHighlightTags
  const loadedPassageKeyRef = useRef<string | undefined>(undefined)
  const recordedHistoryKeyRef = useRef<string | undefined>(undefined)
  const isPassageLoaded =
    !mainReadingQuery.isPlaceholderData && Boolean(mainResult?.success && mainResult.data)
  // Cached tabs stay mounted behind the active one, and another can stand beside it: only the
  // reader being worked in is consulting.
  const isViewerOnScreen = isFormSheet || !isInTab || isActiveBibleTab
  // A screen opened over the reader (a Strong page, an entity) is in front of it.
  const isScreenFocused = useIsFocused()
  // Native mounts the reader outside the routes (WorkspaceReader), where focus says nothing:
  // narrow, a route open at all covers it.
  const isReaderNotCovered = useResponsiveWorkspace() || !sheetRouteAbove

  useEffect(() => {
    if (!isPassageLoaded) return
    const passageKey = `${version}:${book.Numero}:${chapter}:${verse}`
    if (loadedPassageKeyRef.current === passageKey) return
    loadedPassageKeyRef.current = passageKey

    setDisplayedBook(book.Numero)
    setDisplayedChapter(chapter)
    setDisplayedVersion(version)
    Sentry.addBreadcrumb({
      category: 'bible viewer',
      message: 'Load verses',
      data: { book: book.Numero, chapter, verse, version },
    })
  }, [book.Numero, chapter, isPassageLoaded, verse, version])

  // « Mon parcours » (prototype, development builds only): a chapter shown on screen counts as
  // read today, where the reading journal will ask for its coverage and time; what it changes
  // (the lamp lit, a day caught up, a step) is said once at its foot.
  const journeyReading = useJourneyReading()
  useEffect(() => {
    if (!journeyReading.enabled || !isViewerOnScreen || isIntroduction || !isPassageLoaded) return
    journeyReading.readChapter(book.Numero, chapter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    journeyReading.enabled,
    isViewerOnScreen,
    isIntroduction,
    isPassageLoaded,
    book.Numero,
    chapter,
  ])
  const journeyCelebration = journeyReading.enabled
    ? journeyReading.celebrations[chapterKey(book.Numero, chapter)]
    : undefined

  // A Book introduction is recorded once its page shows, as an entry of its own (ADR-0121).
  const isIntroductionShown = isIntroduction && bookIntroductionView?.status === 'ready'
  useEffect(() => {
    if (!isViewerOnScreen || !(isIntroduction ? isIntroductionShown : isPassageLoaded)) return
    const historyKey = isIntroduction
      ? `${version}:${book.Numero}:introduction`
      : `${version}:${book.Numero}:${chapter}:${verse}`
    if (recordedHistoryKeyRef.current === historyKey) return
    recordedHistoryKeyRef.current = historyKey

    addHistory({
      book: book.Numero,
      chapter: isIntroduction ? 1 : chapter,
      verse: isIntroduction ? 1 : verse,
      version,
      type: 'verse',
      ...(isIntroduction ? { bookIntro: true as const } : {}),
      date: Date.now(),
    })
  }, [
    addHistory,
    book.Numero,
    chapter,
    isIntroduction,
    isIntroductionShown,
    isPassageLoaded,
    isViewerOnScreen,
    verse,
    version,
  ])

  const prevBook = usePrevious(book.Numero)
  const prevChapter = usePrevious(chapter)

  useEffect(() => {
    // Only clear selected verses when book or chapter changes
    if (prevBook !== undefined && (prevBook !== book.Numero || prevChapter !== chapter)) {
      actions.clearSelectedVerses()
    }
  }, [actions, book.Numero, chapter, prevBook, prevChapter])

  const addHiglightAndOpenQuickTags = (color: string) => {
    dispatch(addHighlight({ color, selectedVerses, version: selectionVersion }))
  }

  const addTag = () => {
    setUnifiedTagsModal({
      mode: 'select',
      entity: 'highlights',
      ids: selectedVerses,
    })
  }

  const toggleCreateNote = () => {
    const verseKeys = getSelectedVerseKeys(selectedVerses)
    openNote({ verseKeys, version: selectionVersion })
  }

  const toggleCreateLink = () => {
    const params = getSelectedVersesLinkParams(selectedVerses, selectionVersion)
    pushRouteOnce({
      pathname: '/link',
      params,
    })
  }

  const toggleCreateStudyRelation = () => {
    const endpoint = getSelectedVersesRelationEndpoint(selectedVerses, selectionVersion)
    if (!endpoint) return
    setCreateRelationSourceEndpoint(endpoint)
    createRelationModal.open()
  }

  const handleRelationCreatedFromSelection = () => {
    createRelationModal.close()
    actions.clearSelectedVerses()
  }

  const openResourceForVerse = (res: BibleResource, ver: string, verseVersion = version) => {
    setResourceModalSelection({
      selectedVersion: verseVersion,
      selectedVerses: { [ver]: true },
    })
    onChangeResourceType(res)
    resourceModal.open()
  }

  const changeResourceModalVerse = (ver: string) => {
    if (resourceModalSelection) {
      setResourceModalSelection(current =>
        current ? { ...current, selectedVerses: { [ver]: true } } : current
      )
      return
    }

    actions.selectSelectedVerse(ver)
  }

  // Add to study handlers
  const handleOpenAddToStudy = () => {
    if (!isLogged) {
      toast.info(t('study.loginRequired'))
      return
    }

    addToStudyModal.open()
  }

  const handleSelectStudy = useCallback(
    async (studyId: string, format?: 'inline' | 'block') => {
      // Capture verse data immediately when study is selected
      const { title, content } = await getVersesContent({
        verses: selectedVerses,
        version: selectionVersion,
        loadVerseTexts: (versionId, verseKeys) =>
          loadBibleVerseTexts(resources, versionId, verseKeys),
      })

      const verseData = {
        title,
        content,
        version: selectionVersion,
        verses: getSelectedVersesStudyPayload(selectedVerses),
      }

      if (format) {
        // Written beside, the verses stay selected: they also lead the commentaries on screen
        const isBeside = findStudyEditor(studyId)?.isOnScreen
        addVerseToStudy(studyId, verseData, format)
        if (!isBeside) actions.clearSelectedVerses()
        return
      }
      setPendingVerseData({ studyId, verseData })
      verseFormatModal.open()
    },
    [resources, selectedVerses, selectionVersion, verseFormatModal, addVerseToStudy, actions]
  )

  const handleSelectFormat = useCallback(
    (format: 'inline' | 'block') => {
      if (!pendingVerseData) return

      addVerseToStudy(pendingVerseData.studyId, pendingVerseData.verseData, format)

      // Close both modals and reset state
      verseFormatModal.close()
      addToStudyModal.close()
      setPendingVerseData(null)
      actions.clearSelectedVerses()
    },
    [pendingVerseData, addVerseToStudy, verseFormatModal, addToStudyModal, actions]
  )

  // Pin verses handler - toggles focus on/off
  const handlePinVerses = () => {
    if (getSelectedVersesFocusAction(selectedVerses, focusVerses) === 'clear-focus') {
      actions.clearFocusVerses()
    } else {
      actions.pinSelectedVerses()
    }
  }

  // Bookmark handler
  const handleAddBookmark = () => {
    const location = getSelectedVersesBookmarkLocation(selectedVerses)
    if (location) {
      setSelectedVerseForBookmark({
        book: location.book,
        chapter: location.chapter,
        verse: location.verse,
        version: selectionVersion,
      })
      setEditingBookmark(null)
      // Use setTimeout to ensure state is updated before presenting
      setTimeout(() => bookmarkModalRef.current?.present(), 0)
    }
  }

  // Handler for opening bookmark modal from DOM (existing bookmark)
  const handleOpenBookmarkModal = useCallback((bookmark: Bookmark) => {
    setEditingBookmark(bookmark)
    setSelectedVerseForBookmark(null)
    // Use setTimeout to ensure state is updated before presenting
    setTimeout(() => bookmarkModalRef.current?.present(), 0)
  }, [])

  // Tabs side by side: the word opens beside the text, in the Strong tab that follows it or in the
  // side panel. Several entries under one word: the reader picks one in the preview first.
  const openWordBeside = (selection: StrongSelection) => {
    const word = getStrongSelectionEntry(selection)
    const route = word && createStrongDetailRoute('index', word)
    if (route && isNewTabPress()) {
      pushRouteOnce(route)
      return true
    }
    if (pressWord({ selection, word })) return true
    if (!route || hasSeveralStrongEntries(selection)) return false
    pushRouteOnce(route)
    return true
  }

  const setSelectedCode = (selection: StrongSelection) => {
    if (hasReaderColumns && isInTab && openWordBeside(selection)) return

    if (
      strongSelectionData?.occurrenceId &&
      strongSelectionData.occurrenceId === selection.occurrenceId
    ) {
      setSelectedCodeState(null)
      strongSelectionModal.close()
      return
    }

    setSelectedCodeState(selection)
    setStrongSelectionData(selection)
    strongSelectionModal.open()
    // On a phone, the Strong tab that follows this text goes to the word behind the sheet.
    const word = isInTab ? getStrongSelectionEntry(selection) : undefined
    if (word) followWordBehind(word)
  }

  // Pressed in a text beside this one, the word is marked here too, in the same chapter.
  const pressedWordHere =
    isInTab &&
    pressedWord?.tabIds.includes(bible.id) &&
    pressedWord.selection.book === book.Numero &&
    (pressedWord.selection.chapter ?? chapter) === chapter
      ? pressedWord.selection
      : null

  const closeStrongSelection = () => {
    setSelectedCodeState(null)
    setStrongSelectionData(null)
  }

  const startClosingStrongSelection = () => {
    setSelectedCodeState(null)
  }

  const closeOpenStrongSelection = () => {
    if (!strongSelectionData) return

    setSelectedCodeState(null)
    strongSelectionModal.close()
  }

  const dismissStrongSelection = useEffectEvent(closeOpenStrongSelection)

  useEffect(() => {
    if (
      previousStrongSelectionDOMContextKey !== undefined &&
      previousStrongSelectionDOMContextKey !== strongSelectionDOMContextKey
    ) {
      dismissStrongSelection()
    }
  }, [previousStrongSelectionDOMContextKey, strongSelectionDOMContextKey])

  useEffect(() => {
    if (shouldDismissStrongSelectionForViewerState({ isActiveBibleTab, isFormSheet, isInTab })) {
      dismissStrongSelection()
    }
  }, [isActiveBibleTab, isFormSheet, isInTab])

  useLayoutEffect(
    () => () => {
      strongSelectionModalRef.current?.dismiss()
    },
    [strongSelectionModalRef]
  )

  // Cross-version annotations modal handlers
  const handleOpenCrossVersionModal = useCallback(
    (verseKey: string, versions: CrossVersionAnnotation[]) => {
      setCrossVersionModalData({ verseKey, versions })
      crossVersionModal.open()
    },
    [crossVersionModal]
  )

  // Verse tags modal handler
  const handleOpenVerseTagsModal = useCallback(
    (verseKey: string) => {
      setVerseTagsModalKey(verseKey)
      verseTagsModal.open()
    },
    [verseTagsModal]
  )

  const handleCrossVersionSwitchVersion = useCallback(
    (newVersion: VersionCode, verse: number) => {
      actions.setSelectedVersion(newVersion)
      actions.setSelectedVerse(verse)
      crossVersionModal.close()
      setCrossVersionModalData(null)
    },
    [actions, crossVersionModal]
  )

  const handleOpenCanonicalBibleNote = (note: CanonicalBibleNote) => {
    setCanonicalBibleNote(note)
    canonicalBibleNoteModal.open()
  }

  // A reference in a note of the version's own text, opened from its sheet.
  const handleCanonicalBibleReferencePress = (osis: string) => {
    const target = osisToBibleReferenceTarget(osis)
    if (!target) return

    pushRouteOnce({
      pathname: '/bible-view',
      params: {
        contextDisplayMode: 'focused',
        book: JSON.stringify(getBook(target.book)),
        chapter: String(target.chapter),
        verse: String(target.verse),
        version,
        ...(target.focusVerses ? { focusVerses: JSON.stringify(target.focusVerses) } : {}),
      },
    })
  }

  const handleCrossVersionOpenInNewTab = useCallback(
    (newVersion: VersionCode) => {
      openInNewTab(
        {
          ...bible,
          id: `bible-${generateUUID()}`,
          data: selectBibleTabVersion(
            {
              ...bible.data,
              contextDisplayMode: 'fullChapter',
            },
            newVersion
          ),
        },
        {
          autoRedirect: true,
        }
      )
      crossVersionModal.close()
      setCrossVersionModalData(null)
    },
    [bible, openInNewTab, crossVersionModal]
  )

  // console.log('[Bible] BibleViewer', version, book.Numero, chapter, verse)

  // Apply the mode policy before personal Bible data crosses the DOM bridge.
  const viewerPersonalData = getBibleViewerPersonalData(hidePersonalBibleData, {
    isSelectionMode,
    selectedVerses,
    highlightedVerses: highlightedVersesByChapter,
    notedVerses: notesByChapter,
    allNotes,
    bookmarkedVerses,
    linkedVerses: linksByChapter,
    allLinks,
    studyRelations: studyRelationsByChapter,
    wordAnnotations: wordAnnotationsByChapter,
    annotationMode: annotationMode.enabled,
    wordAnnotationsInOtherVersions,
    taggedVersesInChapter,
    versesWithNonHighlightTags,
  })

  const reader: Reader = {
    now: () => ({
      tabId: bible.id,
      tabAtom: bibleAtom,
      coverage: coverageData,
      bookIntroductions,
      annotationMode: viewerPersonalData.annotationMode ?? false,
      annotationSession: annotationMode.session,
      // The verses of each column, the main version's first, as the page holds them
      versesByVersion: {
        ...Object.fromEntries(
          displayedParallelVerses.map(parallel => [parallel.id, parallel.verses])
        ),
        [version]: verses,
      },
      isFormSheet: Boolean(isFormSheet),
      keepControlsVisible,
      hasPlanDayStep: Boolean(planDayStep),
      hidesPersonalData: hidePersonalBibleData,
      interlinearReadingVersions,
      parallelColumnVersions: displayedParallelVerses.map(parallel => parallel.id),
      inlineCommentaries: {
        chips: [
          ...inlinePlacement.introduction,
          ...Object.values(inlinePlacement.afterVerses).flat(),
        ],
        indexes: inlineCommentaryQuery.data?.indexes ?? [],
      },
      bookmarks: viewerPersonalData.bookmarkedVerses,
      wordAnnotations: viewerPersonalData.wordAnnotations,
      wordAnnotationsInOtherVersions: viewerPersonalData.wordAnnotationsInOtherVersions ?? {},
      biblicalEntitiesStatus: chapterEntityModuleStatus,
    }),
    surface: presentation => {
      switch (presentation.kind) {
        case 'column-text-mode':
          textModeSheetsRef.current?.open(presentation.mode, presentation.column)
          return
        case 'plan-day-step':
          planDayStep?.onPress()
          return
        case 'strong-selection':
          setSelectedCode(presentation.selection)
          return
        case 'reading-controls':
          setReadingControlsShown(
            shown => readingMode && (presentation.show === 'toggle' ? !shown : presentation.show)
          )
          return
        case 'verse-resource':
          openResourceForVerse(presentation.resource, presentation.verseKey, presentation.version)
          return
        case 'canonical-note':
          handleOpenCanonicalBibleNote(presentation.note)
          return
        case 'strong-selection-closed':
          closeOpenStrongSelection()
          return
        case 'bookmark':
          handleOpenBookmarkModal(presentation.bookmark)
          return
        case 'cross-version-annotations':
          handleOpenCrossVersionModal(presentation.verseKey, presentation.versions)
          return
        case 'verse-tags':
          handleOpenVerseTagsModal(presentation.verseKey)
          return
        case 'studied-verse':
          setStudiedVerse(presentation.verse)
          return
        case 'verse-sheet':
          if (sheetRange) openVerseSheet(sheetRange)
          return
        case 'chapter-intro':
          if (introTarget) openChapterIntro(introTarget)
          return
        case 'book-reflection': {
          // A conversation opens on the question, and the reader answers it: nothing is sent.
          const context =
            assistantShown && bookIntroductionView?.status === 'ready'
              ? bookReflectionContext(bible, bookIntroductionView)
              : null
          if (context) requestAssistantConversation(context, context.label)
          return
        }
      }
    },
  }

  // The chapter the page turn opens past the last spread, announced there in book reading.
  const nextChapter =
    !isIntroduction && !isContextFocused && canGoToNextPlanChapter(planPassage, planLocation)
      ? getAdjacentChapter(bible.data, 'next', coverageData, { bookIntroductions })
      : undefined
  // Reading mode turns its pages into the chapters on either side: their text is read ahead, so
  // the turn waits only for the page to be laid out.
  const queryClient = useQueryClient()
  const neighbours = readingMode
    ? (['previous', 'next'] as const)
        .map(direction =>
          getAdjacentChapter(bible.data, direction, coverageData, { bookIntroductions })
        )
        .filter(location => location && !location.bookIntro)
    : []
  const neighbourKey = neighbours.map(location => `${location?.book.Numero}:${location?.chapter}`)
  useEffect(() => {
    if (!mainChapterData) return
    for (const location of neighbours) {
      if (!location) continue
      void queryClient.prefetchQuery(
        bibleChapterQueryOptions(
          { ...mainChapterRequest, book: location.book.Numero, chapter: location.chapter },
          resources
        )
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neighbourKey.join(','), Boolean(mainChapterData), version])
  const domProps = {
    tabId: bible.id,
    nextChapter,
    onReaderIntent: message => handleReaderIntent(message, reader, readerWorld),
    book,
    chapter,
    isLoading,
    personalBibleDataEnabled: !hidePersonalBibleData,
    setSelectedVerse: actions.setSelectedVerse,
    version,
    interlinearMode,
    contextDisplayMode,
    isSelectionMode: viewerPersonalData.isSelectionMode,
    verses,
    parallelVerses: displayedParallelVerses,
    parallelColumnWidth,
    parallelDisplayMode,
    columnTextModeControls: parallelVersions.length
      ? getColumnTextModeControls(bible.data)
      : undefined,
    focusVerses,
    inPlan: Boolean(planPassage),
    selectedVerses: viewerPersonalData.selectedVerses,
    selectedVersesVersion: selectionVersion,
    highlightedVerses: viewerPersonalData.highlightedVerses,
    notedVerses: viewerPersonalData.notedVerses,
    allNotes: viewerPersonalData.allNotes,
    bookmarkedVerses: viewerPersonalData.bookmarkedVerses,
    linkedVerses: viewerPersonalData.linkedVerses,
    allLinks: viewerPersonalData.allLinks,
    studyRelations: viewerPersonalData.studyRelations,
    wordAnnotations: viewerPersonalData.wordAnnotations,
    settings: pageSettings,
    verseToScroll: verse,
    verseNavigationRequest,
    pericopeChapter: getVersesPericopeChapter(pericope, verses),
    parallelPericopeChapters,
    passageMedia,
    selectedCode: ownSelectedCode ?? pressedWordHere,
    planDayStep: planDayStepView,
    // Annotation mode props
    annotationMode: viewerPersonalData.annotationMode,
    clearSelectionTrigger: annotationMode.clearSelectionTrigger,
    applyAnnotationTrigger: annotationMode.applyAnnotationTrigger,
    eraseSelectionTrigger: annotationMode.eraseSelectionTrigger,
    clearAnnotationSelectionTrigger: annotationMode.clearAnnotationSelectionTrigger,
    selectedAnnotationId: annotationMode.selectedAnnotation?.id ?? null,
    // Cross-version annotations
    wordAnnotationsInOtherVersions: viewerPersonalData.wordAnnotationsInOtherVersions,
    // Verse tags
    taggedVersesInChapter: viewerPersonalData.taggedVersesInChapter,
    versesWithNonHighlightTags: viewerPersonalData.versesWithNonHighlightTags,
    // Red words
    redWords: settings.redWordsDisplay ? redWords : null,
    parallelRedWords: settings.redWordsDisplay ? parallelRedWords : undefined,
    inlineCommentaries,
    chapterEntities,
    chapterEntitiesLoaded,
    chapterEntityPortraits,
    chapterNewCards,
    journeyCelebration: journeyCelebration && journeyCelebrationView(journeyCelebration, t),
    focusStudy,
    focusStudyTranslations,
    chapterIntroduction: introTarget ? t('chapterIntro.button') : undefined,
    bookIntroduction:
      bookIntroductionView?.status === 'ready'
        ? { ...bookIntroductionView, askStrobi: assistantShown }
        : bookIntroductionView,
    chapterEntityModuleStatus,
    chapterEntityDownloadState,
    isFormSheet,
    isReaderInFront: isScreenFocused && isViewerOnScreen && isReaderNotCovered,
    error,
    // Zen (« Texte seul »): the text alone, with its highlights faded and Strobi's introduction
    // kept. Nothing is changed, only left off the page. What follows the chapter's last verse (its
    // people, places and videos) stays: it never interrupts the text.
    ...(zen && {
      notedVerses: {},
      allNotes: {},
      bookmarkedVerses: {},
      linkedVerses: {},
      allLinks: {},
      studyRelations: {},
      taggedVersesInChapter: {},
      versesWithNonHighlightTags: {},
      passageMedia: { ...passageMedia, introduction: [], afterVerses: {} },
      inlineCommentaries: undefined,
      // The highlights stay (faded), without their tags; the other versions' marks go too
      highlightedVerses: withoutTags(viewerPersonalData.highlightedVerses),
      wordAnnotations: Object.fromEntries(
        Object.entries(withoutTags(viewerPersonalData.wordAnnotations)).map(([id, annotation]) => [
          id,
          // Nor their notes' counts
          { ...annotation, noteId: undefined },
        ])
      ),
      wordAnnotationsInOtherVersions: undefined,
    }),
  } satisfies Parameters<typeof BibleDOMWrapper>[0]

  // Push props to shared atom when this is the active Bible tab.
  useLayoutEffect(() => {
    if (!useSharedDOM) return
    if (isActiveBibleTab) {
      setSharedProps(domProps)
    }
  })

  // Exit annotation mode when this tab becomes inactive
  const exitAnnotationModeIfInactive = useEffectEvent(() => {
    if (useSharedDOM && !isActiveBibleTab && annotationMode.enabled) {
      handleExitAnnotationMode()
    }
  })
  useEffect(() => {
    exitAnnotationModeIfInactive()
  }, [isActiveBibleTab])

  // Track PortalHost lifecycle for Sentry (context for native Android crashes)
  useEffect(() => {
    if (!useSharedDOM) return
    Sentry.addBreadcrumb({
      category: 'bible-host',
      message: 'PortalHost mount',
      data: { tabId: bible.id },
      level: 'info',
    })
    return () => {
      Sentry.addBreadcrumb({
        category: 'bible-host',
        message: 'PortalHost unmount',
        data: { tabId: bible.id },
        level: 'info',
      })
      setBibleDOMHostLayouts(current => {
        if (!current[bible.id]) return current
        const next = { ...current }
        delete next[bible.id]
        return next
      })
    }
  }, [useSharedDOM, bible.id, setBibleDOMHostLayouts])

  // Track tab activation changes for Sentry
  useEffect(() => {
    if (!useSharedDOM) return
    Sentry.addBreadcrumb({
      category: 'bible-host',
      message: `Tab ${isActiveBibleTab ? 'activated' : 'deactivated'}`,
      data: { tabId: bible.id },
      level: 'info',
    })
  }, [useSharedDOM, isActiveBibleTab, bible.id])

  const handleBibleDOMHostLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (!useSharedDOM) return

    const width = Math.round(layout.width)
    const height = Math.round(layout.height)
    if (width <= 0 || height <= 0) return

    setBibleDOMHostLayouts(current => {
      const previous = current[bible.id]
      if (previous?.width === width && previous?.height === height) return current

      Sentry.addBreadcrumb({
        category: 'bible-host',
        message: 'PortalHost layout changed',
        data: { tabId: bible.id, width, height },
        level: 'info',
      })

      return { ...current, [bible.id]: { width, height } }
    })
  }

  return (
    <BibleViewport
      className="overflow-hidden border-continuous flex-[1] bg-reverse"
      // Clear a landscape iPhone's camera, as SafeAreaBox does for other pages. In reading mode
      // the pages run to the screen's edges and keep the status bar's room themselves
      // (readingModeRoomAtom): its coming and going must not resize them.
      style={
        isFormSheet || readingMode
          ? undefined
          : { paddingRight: rightInset, paddingLeft: leftInset }
      }
    >
      <RightInsetCleared>
        <BibleReaderShortcuts
          tabId={bible.id}
          version={selectionVersion}
          selectedVerses={selectedVerses}
          // Reading mode's arrows turn its pages (ReadingModeToolbar.web)
          canChangeChapter={!isLoading && !isContextFocused && !isAnnotating && !readingMode}
          canSelect={!isAnnotating && !hidePersonalBibleData}
          onPreviousChapter={goToPrevAvailableChapter}
          onNextChapter={goToNextAvailableChapter}
          onSelect={verses => actions.selectAllVerses(verses, selectionVersion)}
        />
        {!readingMode && (
          <BibleHeader
            onNavigateToVerse={destination => {
              // A plan keeps its passage: reaching another verse only opens the whole chapter.
              if (isContextFocused && planPassage) actions.expandContext()
              else if (isContextFocused) actions.clearFocusVerses()
              actions.setSelectedVerse(destination)
              setOwnVerseRequests(request => request + 1)
            }}
            bibleAtom={bibleAtom}
            onBibleParamsClick={bibleParamsModal.open}
            isFormSheet={isFormSheet}
            isInTab={isInTab}
            annotationModeEnabled={annotationMode.enabled && !hidePersonalBibleData}
            annotationSelection={
              annotationMode.selection
                ? {
                    startVerseKey: annotationMode.selection.start.verseKey,
                    endVerseKey: annotationMode.selection.end.verseKey,
                  }
                : null
            }
            annotatedVersion={annotationMode.version}
            hidePersonalBibleData={hidePersonalBibleData}
            coverage={coverageData}
            onOpenTextMode={(kind, column) => textModeSheetsRef.current?.open(kind, column)}
          />
        )}
        <BibleTextModeSheets bibleAtom={bibleAtom} ref={textModeSheetsRef} />
        {planPassage && !annotationMode.enabled ? (
          <PlanPassageBanner
            reference={planReference}
            focused={focusVerses?.length ? isContextFocused : undefined}
            isFormSheet={isFormSheet}
            onExpand={actions.expandContext}
            onCollapse={actions.collapseContext}
            onExit={actions.exitPlanMode}
          />
        ) : (
          !!focusVerses?.length &&
          !annotationMode.enabled && (
            <PassageContextButton
              focused={isContextFocused}
              isFormSheet={isFormSheet}
              onExpand={actions.expandContext}
              onCollapse={actions.collapseContext}
              onExit={actions.clearFocusVerses}
            />
          )
        )}
        {settings.redWordsDisplay && redWordsFailureIsTemporary && (
          <Box className="border-continuous overflow-hidden bg-reverse border-b-[1px] border-border">
            <ResourceUnavailableView
              identity={{ kind: 'bible', versionId: version }}
              title={t('resource.redWords.temporarilyUnavailable')}
              fileSize={Math.max(
                1,
                Math.round(
                  createOfflineCopyDownloadItem({ kind: 'bible', versionId: version })
                    .estimatedSize / 1_000_000
                )
              )}
              failure={resourceFailureFromAccessError(
                redWordsQuery.error ?? redWordsAvailabilityQuery.error
              )}
              size="small"
              onRetry={() => {
                void redWordsAvailabilityQuery.refetch()
                void redWordsQuery.refetch()
              }}
            />
          </Box>
        )}
        {settings.redWordsDisplay && redWordsUnavailable && (
          <Box className="border-continuous overflow-hidden bg-reverse border-b-[1px] border-border">
            <ResourceUnavailableView
              identity={redWordsUnavailable.recoveryIdentity}
              title={t('resource.redWords.offlineCopyNeeded')}
              offlineTitle={t('resource.redWords.temporarilyUnavailable')}
              fileSize={Math.max(
                1,
                Math.round(
                  createOfflineCopyDownloadItem(redWordsUnavailable.recoveryIdentity)
                    .estimatedSize / 1_000_000
                )
              )}
              failure={resourceFailureFromAvailability({
                reason: redWordsUnavailable.reason,
                recoveries:
                  redWordsUnavailable.reason === 'invalid-offline-copy'
                    ? ['acquire-offline-copy', 'manage-offline-copies']
                    : ['acquire-offline-copy'],
              })}
              size="small"
              onRetry={() => {
                void redWordsAvailabilityQuery.refetch()
                void redWordsQuery.refetch()
              }}
            />
          </Box>
        )}
        {readingCommentaries.length > 0 &&
          (inlineCommentaryQuery.isError || !!inlineCommentaryQuery.data?.unavailable.length) && (
            <Box className="flex-row items-center gap-[12px] px-[16px] py-[8px] bg-reverse">
              <Text className="flex-1 text-[12px] text-tertiary">
                {t('inlineCommentary.unavailable')}
              </Text>
              <TouchableBox
                className="min-h-[44px] justify-center"
                accessibilityRole="button"
                onPress={() => void inlineCommentaryQuery.refetch()}
              >
                <Text className="text-[12px] font-semibold text-link">
                  {t('bible.error.retry')}
                </Text>
              </TouchableBox>
              <TouchableBox
                className="min-h-[44px] justify-center"
                accessibilityRole="button"
                onPress={bibleParamsModal.open}
              >
                <Text className="text-[12px] font-semibold text-link">
                  {t('inlineCommentary.options')}
                </Text>
              </TouchableBox>
            </Box>
          )}
        <Box
          className="overflow-hidden border-continuous flex-[1]"
          style={{ zIndex: domLayerZIndex }}
        >
          {useSharedDOM ? (
            // Keep every host mounted so Android only retargets between
            // stable native parents instead of unmounting/remounting hosts.
            <Box
              className="overflow-hidden border-continuous flex-[1]"
              onLayout={handleBibleDOMHostLayout}
            >
              <BibleDOMPortalHost
                name={getBibleDOMDestination(bible.id)}
                style={{ flex: 1, zIndex: domLayerZIndex }}
              />
              {!isActiveBibleTab && (
                <Box className="overflow-hidden border-continuous absolute top-[0px] left-[0px] right-[0px] bottom-[0px]">
                  <SnapshotPlaceholder uri={bible.previewUri} />
                </Box>
              )}
            </Box>
          ) : (
            // Stack navigation mode: render own BibleDOMWrapper inline
            <BibleDOMWrapper {...domProps} />
          )}
        </Box>
        {!isContextFocused && (
          <FooterInSheetProvider value={!!isFormSheet}>
            {/* The footer floats over the text, not over the side safe areas the viewport clears:
            its buttons centre on the text and stay clear of a camera column (iPhone Duo). */}
            <Box
              pointerEvents="box-none"
              className="absolute top-[0px] bottom-[0px]"
              style={{ left: isFormSheet ? 0 : leftInset, right: isFormSheet ? 0 : rightInset }}
            >
              <BibleFooter
                bibleAtom={bibleAtom}
                disabled={isLoading}
                book={book}
                chapter={chapter}
                coverage={coverageData}
                goToPrevChapter={goToPrevAvailableChapter}
                goToNextChapter={goToNextAvailableChapter}
                version={version}
                isInTab={isInTab}
                bookIntroductions={bookIntroductions}
              />
            </Box>
          </FooterInSheetProvider>
        )}
        <CreateEntityRelationModal
          ref={createRelationModal.getRef()}
          sourceEndpoint={createRelationSourceEndpoint}
          onCreated={handleRelationCreatedFromSelection}
        />
        <ResourcesModal
          resourceModalRef={resourceModal.getRef()}
          bibleAtom={bibleAtom}
          resourceType={resourceType}
          onChangeResourceType={onChangeResourceType}
          isSelectionMode={isSelectionMode}
          selectedVersion={resourceModalSelection?.selectedVersion ?? selectionVersion}
          selectedVerses={resourceModalSelection?.selectedVerses}
          onChangeVerse={changeResourceModalVerse}
        />
        <BibleParamsModal modalRef={bibleParamsModal.getRef()} />
        <ReadingModeSettingsSheet modalRef={readingSettingsSheet.getRef()} />
        <VerseSheetSheet request={verseSheetRequest} onClose={() => setVerseSheetRequest(null)} />
        <AddToStudyModal
          sheetRef={addToStudyModal.getRef()}
          onSelectStudy={handleSelectStudy}
          reference={selectedVersesReference}
        />
        <VerseFormatSheet
          sheetRef={verseFormatModal.getRef()}
          onSelectFormat={handleSelectFormat}
          reference={pendingVerseData?.verseData.title || selectedVersesReference}
        />
        {readingMode && (
          <BookmarkModal
            sheetRef={chapterBookmarkModalRef}
            book={book.Numero}
            chapter={chapter}
            version={version}
            existingBookmark={chapterBookmark}
          />
        )}
        <BookmarkModal
          sheetRef={bookmarkModalRef}
          onClose={() => {
            setSelectedVerseForBookmark(null)
            setEditingBookmark(null)
          }}
          book={selectedVerseForBookmark?.book ?? editingBookmark?.book}
          chapter={selectedVerseForBookmark?.chapter ?? editingBookmark?.chapter}
          verse={selectedVerseForBookmark?.verse ?? editingBookmark?.verse}
          version={selectedVerseForBookmark?.version ?? version}
          existingBookmark={editingBookmark || undefined}
        />
        <BibleSelectionSheet
          ref={selectionSheet.getRef()}
          isAnnotating={isAnnotating}
          verses={
            hidePersonalBibleData
              ? null
              : {
                  isSelectionMode,
                  selectedVerseHighlightColor,
                  onChangeResourceType: val => {
                    setResourceModalSelection(null)
                    onChangeResourceType(val)
                    resourceModal.open()
                  },
                  onCreateNoteClick: toggleCreateNote,
                  onCreateLinkClick: toggleCreateLink,
                  onCreateStudyRelationClick: toggleCreateStudyRelation,
                  addHighlight: addHiglightAndOpenQuickTags,
                  addTag,
                  removeHighlight: () => {
                    dispatch(removeHighlight({ selectedVerses }))
                  },
                  clearSelectedVerses: actions.clearSelectedVerses,
                  selectedVerses,
                  selectAllVerses,
                  version: selectionVersion,
                  onAddToStudy: handleOpenAddToStudy,
                  onSelectStudy: handleSelectStudy,
                  onAddBookmark: handleAddBookmark,
                  onPinVerses: handlePinVerses,
                  focusVerses,
                }
          }
          annotation={{
            hasSelection: annotationMode.hasSelection,
            selection: annotationMode.selection,
            onApplyAnnotation: handleApplyAnnotation,
            onClearSelection: annotationMode.clearSelection,
            onEraseAnnotations: handleEraseAnnotations,
            onClose: handleExitAnnotationMode,
            selectedAnnotation: annotationMode.selectedAnnotation,
            onChangeAnnotationColor: annotationMode.changeAnnotationColor,
            onChangeAnnotationType: annotationMode.changeAnnotationType,
            onDeleteAnnotation: handleDeleteAnnotation,
            onClearAnnotationSelection: annotationMode.clearAnnotationSelection,
            onNotePress: handleAnnotationNotePress,
            onTagsPress: handleAnnotationTagsPress,
            onRelationsPress: handleAnnotationRelationsPress,
            tagsCount: Object.keys(annotationMode.selectedAnnotation?.tags || {}).length,
            relationsCount: annotationRelationCount,
            annotatedVersion: annotationMode.version,
            entryVerseKey: annotationMode.entryVerseKey,
            isEnabled: isAnnotating,
            verses: annotatedVerses,
            focusVerses,
            onFocusVerses: handleFocusAnnotatedVerses,
            onAnnotateWords: handleAnnotateWords,
          }}
        />
        <CrossVersionAnnotationsModal
          sheetRef={crossVersionModal.getRef()}
          verseKey={crossVersionModalData?.verseKey ?? null}
          versions={crossVersionModalData?.versions ?? []}
          onSwitchVersion={handleCrossVersionSwitchVersion}
          onOpenInNewTab={handleCrossVersionOpenInNewTab}
          onClose={() => setCrossVersionModalData(null)}
        />
        <VerseTagsModal
          ref={verseTagsModal.getRef()}
          verseKey={verseTagsModalKey}
          version={displayedVersions}
        />
        <CanonicalBibleNoteSheet
          sheetRef={canonicalBibleNoteModal.getRef()}
          note={canonicalBibleNote}
          onReferencePress={handleCanonicalBibleReferencePress}
        />
        <StrongSelectionSheet
          sheetRef={strongSelectionModalRef}
          version={strongSelectionData?.version}
          book={strongSelectionData?.book}
          chapter={strongSelectionData?.chapter}
          verse={strongSelectionData?.verse}
          word={strongSelectionData?.word}
          identities={strongSelectionData?.identities ?? []}
          morphologies={strongSelectionData?.morphologies ?? []}
          onDismissStart={startClosingStrongSelection}
          onClose={closeStrongSelection}
        />
      </RightInsetCleared>
    </BibleViewport>
  )
}

export default BibleViewer
