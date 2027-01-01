import BibleVerseKeyboardDialog from './BibleVerseKeyboardDialog'
import { useTopBarArea } from '~helpers/useTopBarArea'
import { requestFeatureOnboarding } from '~features/feature-onboarding/featureOnboardingRequests'
import { ONBOARDING_IDS } from '~features/feature-onboarding/onboardingConfig'
import DisplayModeTrigger from './DisplayModeTrigger'
import BibleSelectorTrigger from './BibleSelectorTrigger'
import BibleBookmarkTrigger from '~features/bookmarks/BibleBookmarkTrigger'
import { useBookIntroductionsAvailable } from '~features/bookIntroduction/useBookIntroductionsAvailable'
import { getBookIntroductionMenuActions } from '~features/bookIntroduction/bookIntroductionView'
import { isBookIntroduction } from '~state/bibleTabRecipes'
import BibleOptionsMenu from './BibleOptionsMenu'
import { PAGE_CONTENT_MAX_WIDTH } from '~common/ui/PageContent'
import { useEffect, useRef } from 'react'
import { MenuView, type MenuAction } from '~common/ui/MenuView'
import { useRouter } from 'expo-router'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { getDefaultStore, PrimitiveAtom } from 'jotai/vanilla'
import { useTranslation } from 'react-i18next'
import { FadeIn, FadeOut } from 'react-native-reanimated'
import { Platform, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSelector } from 'react-redux'
import { isFullScreenBibleAtom } from 'src/state/app'
import {
  BibleTab,
  getSelectedVersesVersion,
  parallelColumnWidthAtom,
  parallelDisplayModeAtom,
  useBibleTabActions,
} from 'src/state/tabs'
import Back from '~common/Back'
import ParallelIcon from '~common/ParallelIcon'
import { getReadingBookName, getReadingLanguage } from '~helpers/readingLanguage'
import { type SheetRef } from '~common/sheet'
import Box, {
  AnimatedBox,
  AnimatedTouchableBox,
  AnimatedVStack,
  HStack,
  TouchableBox,
} from '~common/ui/Box'
import { FeatherIcon, IonIcon } from '~common/ui/Icon'
import Text, { AnimatedText } from '~common/ui/Text'
import {
  BIBLE_FORM_SHEET_HEADER_HEIGHT,
  HEADER_HEIGHT,
} from '~features/app-switcher/utils/constants'
import RouteKeepButton from '~features/app-switcher/KeepTabButton'
import { useWindowHeader, WindowHeaderRow } from '~features/app-switcher/WindowHeader'
import { useHeaderSurface } from '~features/app-switcher/headerSurface'
import { useOpenInNewTab } from '~features/app-switcher/utils/useOpenInNewTab'
import BookmarkModal from '~features/bookmarks/BookmarkModal'
import generateUUID from '~helpers/generateUUID'
import { getBookIntroductionShareUrl, getChapterShareUrl } from '~helpers/publicSiteLinks'
import { SHARE_LINK_ACTION, shareResourceLink } from '~features/share/resourceShare'
import truncate from '~helpers/truncate'
import { MIN_ROOMY_PARALLEL_PAGE_WIDTH } from '~common/readingLayout'
import { useResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'
import verseToReference from '~helpers/verseToReference'
import { useCanGoBackInStack } from '~navigation/useCanGoBackInStack'
import { RootState } from '~redux/modules/reducer'
import { makeSelectBookmarkForChapter } from '~redux/selectors/bookmarks'
import { useBookAndVersionSelector } from './BookSelectorSheet/BookSelectorSheetProvider'
import PassageExportSheet from './passageExport/PassageExportSheet'
import { VerseSelectorPopup } from './VerseSelectorPopup'
import { shouldShowBibleBackButton } from './bibleHeaderNavigation'
import { getPassagePreviewMenuActions } from './passagePreviewPresentation'
import { isStrongCapableBibleVersion } from '~helpers/strongBiblePublications'
import StrongMark from './StrongMark'
import {
  isInterlinearCapableBibleVersion,
  isInterlinearModeEnabled,
} from '~helpers/interlinearBiblePublications'
import InterlinearMark from './InterlinearMark'
import type { BibleTextModeKind } from './BibleTextModeSheets'
import type { BibleTextModeColumn } from '~helpers/bibleColumnTextModes'
import type { BibleVersionCoverage } from '~helpers/biblesDb'
import { useTabColumnWidth } from '~features/app-switcher/tabColumnWidth'
import { useWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'
import { windowDragRegion } from '~features/app-switcher/windowChrome'
interface BibleHeaderProps {
  bibleAtom: PrimitiveAtom<BibleTab>
  isFormSheet?: boolean
  onBibleParamsClick: () => void
  annotationModeEnabled?: boolean
  /** The verse keys the words selected in annotation mode start and end in, if any */
  annotationSelection?: { startVerseKey: string; endVerseKey: string } | null
  annotatedVersion?: string
  hidePersonalBibleData?: boolean
  isInTab?: boolean
  coverage?: BibleVersionCoverage
  onNavigateToVerse: (verse: number) => void
  /** Opens the Strong or interlinear sheet of a column: 0 is the main version. */
  onOpenTextMode: (kind: BibleTextModeKind, column: BibleTextModeColumn) => void
}

/** Under this width, a window's header keeps its display buttons in its menu. */
const MIN_DISPLAY_BUTTONS_WIDTH = 640
/** Under this width, a long book name is cut short to keep the version beside it. */
const MIN_WINDOW_TITLE_WIDTH = 380

/** Least room above the collapsed header's title, where no top safe area gives any. */
const COLLAPSED_HEADER_MIN_TOP = 12

const Header = ({
  isFormSheet,
  bibleAtom,
  onBibleParamsClick,
  annotationModeEnabled,
  annotationSelection,
  annotatedVersion,
  hidePersonalBibleData = false,
  isInTab,
  coverage,
  onNavigateToVerse,
  onOpenTextMode,
}: BibleHeaderProps) => {
  const router = useRouter()
  const { t } = useTranslation()
  const columnRoom = useTabColumnWidth()
  const isSmall = columnRoom < 400
  // The web workspace laid out as windows: an icon, plain selectors, a cross (ADR-0137).
  const isWindow = useWindowHeader()
  const surface = useHeaderSurface()
  // Between other Tabs or in the side panel, the display buttons go into the « … ».
  const hasDisplayButtons =
    !isWindow || (surface?.kind !== 'panel' && columnRoom >= MIN_DISPLAY_BUTTONS_WIDTH)
  const actions = useBibleTabActions(bibleAtom)
  const insets = useSafeAreaInsets()
  const workspaceHeaderInset = useWorkspaceHeaderInset()
  const { openBookSelector, openVersionSelector } = useBookAndVersionSelector()
  const isFullScreenBible = useAtomValue(isFullScreenBibleAtom)
  const setIsFullScreenBible = useSetAtom(isFullScreenBibleAtom)
  const columnWidth = useAtomValue(parallelColumnWidthAtom)
  const setColumnWidth = useSetAtom(parallelColumnWidthAtom)
  const displayMode = useAtomValue(parallelDisplayModeAtom)
  const setDisplayMode = useSetAtom(parallelDisplayModeAtom)
  const canGoBackInStack = useCanGoBackInStack()
  const hasBackButton = shouldShowBibleBackButton({
    isFormSheet,
    isInTab,
    canGoBackInStack,
  })
  const openInNewTab = useOpenInNewTab()

  // Bookmark ref
  const bookmarkModalRef = useRef<SheetRef>(null)
  const exportSheetRef = useRef<SheetRef>(null)
  const bible = useAtomValue(bibleAtom)
  const {
    selectedBook: book,
    selectedChapter: chapter,
    selectedVersion: version,
    selectedVerses,
    isSelectionMode,
    parallelVersions,
    focusVerses,
    strongMode = 'hidden',
    interlinearMode = 'hidden',
    planPassage,
  } = bible.data
  const bookNumber = book.Numero
  // Verses are chosen here for something else: nothing to keep.
  const keptText = isSelectionMode ? undefined : bible
  // The frame of the reading speaks the main version's language
  const readingLanguage = getReadingLanguage(version)
  const bookName = getReadingBookName(book, version)
  const bookIntroductionsAvailable = useBookIntroductionsAvailable()
  const isParallel = parallelVersions.length > 0
  const displayVerses = focusVerses

  // Check if verses are selected
  const hasSelectedVerses =
    !hidePersonalBibleData && selectedVerses && Object.keys(selectedVerses).length > 0
  // Parallel reading: the selection belongs to one version, named after the reference
  const selectedVersesReference = isParallel
    ? `${verseToReference(selectedVerses)} · ${getSelectedVersesVersion(bible.data)}`
    : verseToReference(selectedVerses)

  // Annotation mode: the verses the selected words are in, or the chapter without a selection
  const annotationVerseNumbers = annotationSelection
    ? [annotationSelection.startVerseKey, annotationSelection.endVerseKey]
        .map(verseKey => Number(verseKey.split('-')[2]))
        .sort((a, b) => a - b)
    : []
  const annotationReference = [
    verseToReference(
      {
        bookNum: bookNumber,
        chapterNum: chapter,
        verses: annotationVerseNumbers.length
          ? Array.from(
              { length: annotationVerseNumbers[1] - annotationVerseNumbers[0] + 1 },
              (_, index) => annotationVerseNumbers[0] + index
            )
          : undefined,
      },
      { language: readingLanguage }
    ),
    // Annotations belong to the version they are made on
    ...(annotatedVersion ? [annotatedVersion] : []),
  ].join(' · ')

  // Check if current chapter has a bookmark
  const selectBookmarkForChapter = makeSelectBookmarkForChapter()
  const storedCurrentChapterBookmark = useSelector((state: RootState) =>
    selectBookmarkForChapter(state, bookNumber, chapter)
  )
  const currentChapterBookmark = hidePersonalBibleData ? undefined : storedCurrentChapterBookmark

  const hasFocusVerses = focusVerses && focusVerses.length > 0
  const focusedReference = hasFocusVerses
    ? verseToReference(
        { bookNum: bookNumber, chapterNum: chapter, verses: displayVerses },
        { language: readingLanguage }
      )
    : ''
  useEffect(() => {
    const { selectedBook, selectedChapter, selectedVersion, focusVerses } = bible.data
    const ref = isBookIntroduction(bible.data)
      ? `${t(selectedBook.Nom)} · ${t('bookIntroduction.title')}`
      : verseToReference({
          bookNum: selectedBook.Numero,
          chapterNum: selectedChapter,
          verses: focusVerses,
        })
    actions.setTitle(`${ref} - ${selectedVersion}`)
  }, [actions, bible, t])

  const { addParallelVersion, removeParallelVersion, removeAllParallelVersions } = actions
  // The first time, the columns are explained once they are drawn.
  const enterParallelReading = () => {
    addParallelVersion()
    requestFeatureOnboarding(ONBOARDING_IDS.PARALLEL_READING, { delayMs: 900 })
  }

  const isHeaderCollapsed = !isFormSheet && isFullScreenBible
  const headerHeight = isFormSheet ? BIBLE_FORM_SHEET_HEADER_HEIGHT : HEADER_HEIGHT
  const fullScreenOpacity = isHeaderCollapsed ? 0 : 1
  // An open iPhone Duo in portrait: the row rises beside the status bar and leaves its corner.
  const topBar = useTopBarArea()
  const TOP_INSET = isFormSheet ? 0 : topBar.top
  const statusBarRoom = isFormSheet ? 0 : topBar.trailing
  // Raised beside the status bar, the small title stays centred on the time's line.
  const fullScreenTranslateY = isHeaderCollapsed && statusBarRoom == 0 ? -4 : 0
  // Raised beside the status bar, the collapsed header keeps the band's full height: its small
  // title stays on the time's line and the text never scrolls under the status bar.
  // Without a top safe area (an iPhone Duo folded, its camera on the side), the small title keeps
  // off the screen's edge.
  const collapsedTop = Math.max(TOP_INSET, COLLAPSED_HEADER_MIN_TOP)
  const collapsedHeight = statusBarRoom > 0 ? headerHeight + TOP_INSET : 20 + collapsedTop
  // The header spans the reader edge to edge: narrow, no sidebar covers the left safe area (an
  // iPhone Duo folded in landscape keeps its camera there), so the header clears it itself.
  const isWide = useResponsiveWorkspace()
  const leftInset = isFormSheet || isWide ? 0 : insets.left

  const opacityTransitionStyle = {
    opacity: fullScreenOpacity,
    transitionProperty: 'opacity',
    transitionDuration: 300,
  } as const
  const nativeHeaderZIndex = Platform.OS === 'web' ? 1 : undefined

  const translateYTransitionStyle = {
    transform: [{ translateY: fullScreenTranslateY }],
    transitionProperty: 'transform',
    transitionDuration: 300,
  } as const

  const openInBibleTab = () => {
    openInNewTab({
      ...bible,
      id: `bible-${generateUUID()}`,
      data: {
        ...bible.data,
        // A tab is a free reader: it does not stay bound to the passage of a plan.
        planPassage: undefined,
      },
    })
  }

  // Parallel reading chooses each version in its own column: the book stands alone
  const bookTriggerClassName = `overflow-hidden border-continuous items-center justify-center pl-[12px] h-[32px] ${
    isParallel ? 'pr-[12px]' : 'pr-[7px]'
  }`
  const renderBookTriggerContent = (label: string) => (
    <>
      <AnimatedBox
        className={`overflow-hidden border-continuous bg-light-grey absolute left-[0px] bottom-[0px] right-[0px] top-[0px] ${
          isParallel ? 'rounded-full' : 'rounded-tl-[16px] rounded-bl-[16px]'
        }`}
        style={opacityTransitionStyle}
      />
      <AnimatedText
        className="font-bold text-[14px]"
        numberOfLines={1}
        style={translateYTransitionStyle}
      >
        {label}
      </AnimatedText>
    </>
  )
  // A Book introduction reads « Jean · Introduction » wherever the chapter would (ADR-0121).
  const isIntroduction = isBookIntroduction(bible.data)
  const positionLabel = isIntroduction
    ? `${bookName} · ${t('bookIntroduction.title')}`
    : `${bookName} ${chapter}`
  const bookTriggerContent = renderBookTriggerContent(
    isSmall ? truncate(positionLabel, 10) : positionLabel
  )
  // The book selector the chapter header opens; a passage chosen in it ends the focus.
  const renderBookTrigger = (label: string, accessibilityReference: string) => (
    <BibleSelectorTrigger
      kind="book"
      data={getDefaultStore().get(bibleAtom).data}
      actions={actions}
      coverage={coverage}
      bookIntroductions={bookIntroductionsAvailable}
      className={bookTriggerClassName}
      onPress={() => {
        openBookSelector({
          actions,
          data: getDefaultStore().get(bibleAtom).data,
          bookIntroductions: bookIntroductionsAvailable,
        })
      }}
      accessibilityRole="button"
      accessibilityLabel={t('accessibility.chooseBookAndChapter', {
        reference: accessibilityReference,
      })}
    >
      {renderBookTriggerContent(label)}
    </BibleSelectorTrigger>
  )

  const isVerticalParallelMode = displayMode === 'vertical'
  // A computer's screen: the columns take the width there is by themselves, and more of them fit.
  const isComputer = Platform.OS === 'web' && isWide
  const hasRoomyColumns = isComputer && columnRoom >= MIN_ROOMY_PARALLEL_PAGE_WIDTH
  const maxParallelVersions = isComputer ? 5 : 3
  const nextColumnWidth = columnWidth === 50 ? 75 : columnWidth === 75 ? 100 : 50

  const parallelMenuActions: MenuAction[] = [
    {
      id: 'main-version',
      title: `${version} - ${t('Version principale')}`,
      image: 'book',
      attributes: { disabled: true },
    },
    ...parallelVersions.map((parallelVersion, index) => ({
      id: `remove-version-${index}`,
      title: `${parallelVersion} - ${t('Retirer')}`,
      image: 'xmark.circle' as const,
      attributes: { destructive: true },
    })),
    ...(parallelVersions.length < maxParallelVersions
      ? [
          {
            id: 'add-version',
            title: t('Ajouter une version'),
            image: 'plus.circle' as const,
          },
        ]
      : []),
    {
      id: 'toggle-display-mode',
      title: isVerticalParallelMode ? t('Affichage vertical') : t('Affichage horizontal'),
      image: isVerticalParallelMode ? 'arrow.down' : 'arrow.right',
    },
    ...(isVerticalParallelMode || hasRoomyColumns
      ? []
      : [
          {
            id: 'toggle-column-width',
            title: `${t('Largeur des colonnes')} (${columnWidth}%)`,
            image: 'gearshape' as const,
          },
        ]),
    {
      id: 'exit-parallel',
      title: t('Sortir du mode parallèle'),
      image: 'rectangle.portrait.and.arrow.right',
      attributes: { destructive: true },
    },
  ]

  // The chapter, or the book's introduction, as the public site shows it; a version the site does
  // not serve has no link.
  const chapterShareUrl = isIntroduction
    ? getBookIntroductionShareUrl(bookNumber, version)
    : getChapterShareUrl(bookNumber, chapter, version)

  // Parallel display sits in the header, unless a back button leaves no room on a phone
  const hasParallelButton =
    !planPassage && (isParallel || (isWindow ? hasDisplayButtons : !(hasBackButton && isSmall)))

  // A Book introduction is no chapter: it is neither bookmarked nor exported (ADR-0121).
  const mainMenuActions = getBookIntroductionMenuActions<MenuAction>(isIntroduction, [
    ...(!hasParallelButton
      ? [
          {
            id: 'parallel',
            title: t('Affichage parallèle'),
            image: 'rectangle.split.2x1' as const,
            state: isParallel ? ('on' as const) : ('off' as const),
          },
        ]
      : []),
    ...(!hasDisplayButtons
      ? [{ id: 'params', title: t('Police et paramêtres'), image: 'textformat' as const }]
      : []),
    { id: 'history', title: t('history.title'), image: 'clock.arrow.circlepath' },
    ...(!hidePersonalBibleData
      ? [
          {
            id: 'bookmark',
            title: currentChapterBookmark
              ? t('Modifier le marque-page')
              : t('Ajouter un marque-page'),
            image: 'bookmark' as const,
          },
        ]
      : []),
    ...(chapterShareUrl
      ? [{ id: SHARE_LINK_ACTION, title: t('Partager le lien'), image: 'link' as const }]
      : []),
    {
      id: 'export',
      title: t('passageExport.menuAction'),
      image: 'square.and.arrow.up',
    },
    {
      id: 'open-tab',
      title: t('tab.openInNewTab'),
      image: 'arrow.up.forward.square',
    },
  ])

  // Plan mode keeps the chapter header, bound to its passage: no parallel display.
  const chapterMenuActions = planPassage
    ? getPassagePreviewMenuActions(mainMenuActions)
    : mainMenuActions

  const handleMenuAction = (id: string) => {
    switch (id) {
      case 'parallel':
        if (isParallel) removeAllParallelVersions()
        else enterParallelReading()
        break
      case 'history':
        router.push({ pathname: '/history', params: { filter: 'bible' } })
        break
      case 'bookmark':
        bookmarkModalRef.current?.present()
        break
      case SHARE_LINK_ACTION:
        void shareResourceLink({ url: chapterShareUrl })
        break
      case 'export':
        exportSheetRef.current?.present()
        break
      case 'open-tab':
        openInBibleTab()
        break
    }
  }

  // One display segment after the version: the interlinear sheet also offers Strong.
  // Parallel reading: each version sets its own modes, from its chip in the reader.
  const textModeKind: BibleTextModeKind | null = isParallel
    ? null
    : isInterlinearCapableBibleVersion(version)
      ? 'interlinear'
      : isStrongCapableBibleVersion(version)
        ? 'strong'
        : null
  const isTextModeActive =
    textModeKind === 'interlinear'
      ? isInterlinearModeEnabled(interlinearMode)
      : strongMode !== 'hidden'

  // After the version in the chip
  const textModeSegment = textModeKind ? (
    <DisplayModeTrigger
      kind={textModeKind}
      bibleAtom={bibleAtom}
      className="overflow-hidden border-continuous items-center justify-center pl-[8px] pr-[11px] h-[32px]"
      onPress={() => onOpenTextMode(textModeKind, 0)}
      accessibilityRole="button"
      accessibilityLabel={
        textModeKind === 'interlinear'
          ? t('Options du texte original')
          : t('Choisir l’affichage de la Bible Strong')
      }
      accessibilityState={{ selected: isTextModeActive }}
    >
      <AnimatedBox
        className="overflow-hidden border-continuous bg-light-grey rounded-tr-[16px] rounded-br-[16px] absolute left-[0px] bottom-[0px] right-[0px] top-[0px]"
        style={opacityTransitionStyle}
      />
      <AnimatedBox style={opacityTransitionStyle}>
        {textModeKind === 'interlinear' ? (
          <InterlinearMark highlighted={isTextModeActive} />
        ) : (
          <StrongMark highlighted={isTextModeActive} />
        )}
      </AnimatedBox>
    </DisplayModeTrigger>
  ) : null

  // The version opens its selector, after the book, or alone beside a focus's reference
  const renderVersionChip = (standalone: boolean) => (
    <>
      <BibleSelectorTrigger
        kind="version"
        data={getDefaultStore().get(bibleAtom).data}
        actions={actions}
        className={`overflow-hidden border-continuous items-center justify-center h-[32px] ${
          standalone ? 'pl-[12px]' : 'pl-[7px]'
        } ${textModeKind ? 'pr-[7px]' : 'pr-[12px]'}`}
        onPress={() =>
          openVersionSelector({
            actions,
            data: getDefaultStore().get(bibleAtom).data,
          })
        }
        accessibilityRole="button"
        accessibilityLabel={t('accessibility.chooseVersion', { version })}
      >
        <AnimatedBox
          className={`overflow-hidden border-continuous bg-light-grey absolute left-[0px] bottom-[0px] right-[0px] top-[0px] ${
            textModeKind ? '' : 'rounded-tr-[16px] rounded-br-[16px]'
          } ${standalone ? 'rounded-tl-[16px] rounded-bl-[16px]' : ''}`}
          style={opacityTransitionStyle}
        />
        <AnimatedText className="font-bold text-[14px]" style={translateYTransitionStyle}>
          {version}
        </AnimatedText>
      </BibleSelectorTrigger>
      {textModeSegment}
    </>
  )

  const paramsButton = (
    <AnimatedTouchableBox
      className="overflow-hidden border-continuous items-center justify-center w-[36px] h-[40px]"
      onPress={onBibleParamsClick}
      accessibilityRole="button"
      accessibilityLabel={t('Police et paramêtres')}
      style={opacityTransitionStyle}
    >
      <Text className={`font-bold ${isWindow ? 'text-[14px] text-grey' : 'text-[16px]'}`}>Aa</Text>
    </AnimatedTouchableBox>
  )

  // Parallel reading: its menu while it is on, a button that turns it on otherwise.
  const parallelButtons = (
    <>
      {isParallel && (
        <MenuView
          accessibilityLabel={t('accessibility.parallelOptions')}
          actions={parallelMenuActions}
          onPressAction={({ nativeEvent }) => {
            if (nativeEvent.event.startsWith('remove-version-')) {
              const index = Number(nativeEvent.event.replace('remove-version-', ''))
              removeParallelVersion(index)
              return
            }

            switch (nativeEvent.event) {
              case 'add-version':
                addParallelVersion()
                break
              case 'toggle-display-mode':
                setDisplayMode(isVerticalParallelMode ? 'horizontal' : 'vertical')
                break
              case 'toggle-column-width':
                setColumnWidth(nextColumnWidth)
                break
              case 'exit-parallel':
                removeAllParallelVersions()
                break
            }
          }}
        >
          <AnimatedBox
            className="overflow-hidden border-continuous items-center justify-center w-[36px] h-[40px]"
            style={{
              opacity: fullScreenOpacity,
              transitionProperty: 'opacity',
              transitionDuration: 300,
            }}
          >
            <Box className="border-continuous overflow-visible relative">
              <ParallelIcon color="primary" />
              <Box className="overflow-hidden border-continuous absolute bottom-[-2px] right-[-4px] bg-grey rounded-full w-[12px] h-[12px] items-center justify-center">
                <Text className="text-[9px] text-reverse font-bold">
                  {parallelVersions.length + 1}
                </Text>
              </Box>
            </Box>
          </AnimatedBox>
        </MenuView>
      )}
      {!isParallel && hasParallelButton && (
        <AnimatedTouchableBox
          className="overflow-hidden border-continuous items-center justify-center w-[36px] h-[40px]"
          onPress={enterParallelReading}
          accessibilityRole="button"
          accessibilityLabel={t('Affichage parallèle')}
          style={opacityTransitionStyle}
        >
          <ParallelIcon color={isWindow ? 'grey' : 'default'} />
        </AnimatedTouchableBox>
      )}
    </>
  )

  const optionsMenu = (
    <BibleOptionsMenu
      tabActions
      bookNumber={bookNumber}
      chapter={chapter}
      version={version}
      withInlineCommentaries={!isIntroduction}
      withReadingMode={!isFormSheet}
      accessibilityLabel={t('accessibility.bibleOptions')}
      actions={chapterMenuActions}
      onPressAction={({ nativeEvent }) => handleMenuAction(nativeEvent.event)}
    >
      <AnimatedBox
        className="overflow-hidden border-continuous items-center justify-center w-[36px] h-[40px]"
        style={{
          opacity: fullScreenOpacity,
          transitionProperty: 'opacity',
          transitionDuration: 300,
        }}
      >
        <FeatherIcon name="more-vertical" size={18} />
      </AnimatedBox>
    </BibleOptionsMenu>
  )

  // Annotation mode keeps the reading header, naming the selected verses and the mode
  const markedReference = annotationModeEnabled
    ? annotationReference
    : hasSelectedVerses
      ? selectedVersesReference
      : null
  if (isWindow && markedReference) {
    return (
      <Box
        className="w-[100%] bg-reverse border-separator absolute top-[0px] left-[0px]"
        style={{ zIndex: nativeHeaderZIndex, borderBottomWidth: StyleSheet.hairlineWidth }}
        testID="workspace-page-header"
        dataSet={windowDragRegion(workspaceHeaderInset)}
      >
        <WindowHeaderRow universe="bible" canClose text={keptText}>
          <Text className="font-bold text-[14px]" numberOfLines={1}>
            {markedReference}
          </Text>
        </WindowHeaderRow>
      </Box>
    )
  }

  if (annotationModeEnabled) {
    return (
      <AnimatedVStack
        className="border-continuous overflow-visible w-[100%] bg-reverse justify-center px-[15px] border-separator absolute top-[0px] left-[0px]"
        entering={FadeIn}
        exiting={FadeOut}
        key="annotation-mode-header"
        style={{
          paddingTop: TOP_INSET,
          paddingRight: 15 + statusBarRoom,
          height: headerHeight + TOP_INSET,
          zIndex: nativeHeaderZIndex,
          borderBottomWidth: StyleSheet.hairlineWidth,
        }}
      >
        <HStack
          className="overflow-hidden border-continuous mx-auto items-center w-[100%]"
          style={{ maxWidth: PAGE_CONTENT_MAX_WIDTH }}
        >
          {hasBackButton && (
            <Back
              onGoBack={() => {
                setIsFullScreenBible(false)
                console.log('[Bible] onGoBack')
              }}
            >
              <Box className="overflow-hidden border-continuous items-center justify-center w-[50px] h-[32px]">
                <FeatherIcon name="arrow-left" size={20} />
              </Box>
            </Back>
          )}
          <Box className="overflow-hidden border-continuous flex-[1] min-w-0 items-center justify-center">
            <Text className="font-bold text-[14px]" numberOfLines={1}>
              {annotationReference}
            </Text>
          </Box>
        </HStack>
      </AnimatedVStack>
    )
  }

  if (hasSelectedVerses) {
    return (
      <AnimatedVStack
        className="border-continuous overflow-visible w-[100%] bg-reverse justify-center px-[15px] border-separator absolute top-[0px] left-[0px]"
        entering={FadeIn}
        exiting={FadeOut}
        key="selected-verses-header"
        style={{
          paddingTop: TOP_INSET,
          paddingRight: 15 + statusBarRoom,
          height: headerHeight + TOP_INSET,
          zIndex: nativeHeaderZIndex,
          borderBottomWidth: StyleSheet.hairlineWidth,
        }}
      >
        <HStack
          className="overflow-hidden border-continuous mx-auto items-center w-[100%]"
          style={{ maxWidth: PAGE_CONTENT_MAX_WIDTH }}
        >
          {hasBackButton && (
            <Back
              onGoBack={() => {
                setIsFullScreenBible(false)
                console.log('[Bible] onGoBack')
              }}
            >
              <Box className="overflow-hidden border-continuous items-center justify-center w-[50px] h-[32px]">
                <FeatherIcon name="arrow-left" size={20} />
              </Box>
            </Back>
          )}
          <Box className="overflow-hidden border-continuous flex-[1] items-center justify-center">
            <Text className="font-bold text-[14px]">{selectedVersesReference}</Text>
          </Box>
        </HStack>
      </AnimatedVStack>
    )
  }

  const headerSheets = (
    <>
      <BookmarkModal
        sheetRef={bookmarkModalRef}
        book={bookNumber}
        chapter={chapter}
        version={version}
        existingBookmark={currentChapterBookmark || undefined}
      />
      <BibleVerseKeyboardDialog
        bibleAtom={bibleAtom}
        coverage={coverage}
        onNavigate={onNavigateToVerse}
      />
      <PassageExportSheet
        ref={exportSheetRef}
        sourceType="chapter"
        bookNumber={bookNumber}
        chapterNumber={chapter}
        version={version}
      />
      {currentChapterBookmark && !isIntroduction && (
        <Box className="overflow-hidden border-continuous absolute right-[24px] bottom-[-18px]">
          <BibleBookmarkTrigger
            book={bookNumber}
            chapter={chapter}
            version={version}
            onPress={() => bookmarkModalRef.current?.present()}
            accessibilityLabel={t('Modifier le marque-page')}
          >
            <IonIcon name="bookmark" size={24} color={currentChapterBookmark.color} />
          </BibleBookmarkTrigger>
        </Box>
      )}
    </>
  )

  const windowTitle = hasFocusVerses && !planPassage ? focusedReference : positionLabel
  if (isWindow) {
    return (
      <Box
        className="overflow-visible w-[100%] bg-reverse border-separator absolute top-[0px] left-[0px]"
        style={{ zIndex: nativeHeaderZIndex, borderBottomWidth: StyleSheet.hairlineWidth }}
        testID="workspace-page-header"
        dataSet={windowDragRegion(workspaceHeaderInset)}
      >
        <WindowHeaderRow
          universe="bible"
          canClose
          text={keptText}
          actions={
            !isSelectionMode && (
              <>
                {parallelButtons}
                {hasDisplayButtons && paramsButton}
                {optionsMenu}
              </>
            )
          }
        >
          {planPassage ? (
            // The plan bounds the reading, so the passage reads as a label, not a selector.
            <Box className={bookTriggerClassName} accessibilityLabel={positionLabel}>
              {renderBookTriggerContent(positionLabel)}
            </Box>
          ) : (
            renderBookTrigger(
              columnRoom < MIN_WINDOW_TITLE_WIDTH ? truncate(windowTitle, 12) : windowTitle,
              windowTitle
            )
          )}
          {!isParallel && renderVersionChip(false)}
          {!hasFocusVerses && (
            <VerseSelectorPopup bibleAtom={bibleAtom} coverage={coverage} preferCoverage>
              <Box className="items-center justify-center w-[28px] h-[32px] rounded-[8px] hover:bg-light-grey">
                <FeatherIcon name="chevrons-down" size={18} style={{ opacity: 0.3 }} />
              </Box>
            </VerseSelectorPopup>
          )}
        </WindowHeaderRow>
        {headerSheets}
      </Box>
    )
  }

  // Recreate the native animated frame when leaving focus: reusing it can keep
  // the newly mounted book selector invisible on iOS.
  return (
    <AnimatedVStack
      className="border-continuous overflow-visible justify-center w-[100%] bg-reverse border-separator absolute top-[0px] left-[0px]"
      style={[
        {
          paddingTop: isHeaderCollapsed && statusBarRoom == 0 ? collapsedTop : TOP_INSET,
          paddingLeft: workspaceHeaderInset + leftInset,
          paddingRight: statusBarRoom,
          zIndex: nativeHeaderZIndex,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
        {
          height: isHeaderCollapsed ? collapsedHeight : undefined,
          minHeight: isHeaderCollapsed ? collapsedHeight : headerHeight + TOP_INSET,
          transitionProperty: 'height',
          transitionDuration: 300,
        },
      ]}
      testID="workspace-page-header"
      dataSet={windowDragRegion(workspaceHeaderInset)}
      key={planPassage ? 'plan-header' : hasFocusVerses ? 'focused-header' : 'chapter-header'}
      entering={FadeIn}
      exiting={FadeOut}
    >
      <HStack
        className="overflow-hidden border-continuous mx-auto items-center w-[100%]"
        style={{ maxWidth: PAGE_CONTENT_MAX_WIDTH }}
      >
        {hasBackButton ? (
          <Back
            onGoBack={() => {
              setIsFullScreenBible(false)
              console.log('[Bible] onGoBack')
            }}
          >
            <AnimatedBox
              className="overflow-hidden border-continuous items-center justify-center w-[50px] h-[32px]"
              style={translateYTransitionStyle}
            >
              <FeatherIcon name="arrow-left" size={20} />
            </AnimatedBox>
          </Back>
        ) : null}
        {hasFocusVerses && !planPassage ? (
          <HStack className="overflow-hidden border-continuous flex-1 items-center">
            <HStack className="overflow-hidden border-continuous flex-1 min-w-0 items-center gap-[3px] pl-[10px]">
              <HStack className="overflow-hidden border-continuous shrink min-w-0">
                {renderBookTrigger(
                  isParallel ? `${focusedReference} - ${version}` : focusedReference,
                  focusedReference
                )}
              </HStack>
              {!isParallel && (
                <HStack className="overflow-hidden border-continuous shrink-0">
                  {renderVersionChip(false)}
                </HStack>
              )}
            </HStack>
            <RouteKeepButton isShort text={keptText} />
            {paramsButton}
            <BibleOptionsMenu
              tabActions
              bookNumber={bookNumber}
              chapter={chapter}
              version={version}
              withInlineCommentaries={!isIntroduction}
              withReadingMode={!isFormSheet}
              accessibilityLabel={t('accessibility.bibleOptions')}
              actions={getPassagePreviewMenuActions(mainMenuActions)}
              onPressAction={({ nativeEvent }) => handleMenuAction(nativeEvent.event)}
            >
              <AnimatedBox
                className="overflow-hidden border-continuous items-center justify-center w-[36px] h-[40px]"
                style={opacityTransitionStyle}
              >
                <FeatherIcon name="more-vertical" size={18} />
              </AnimatedBox>
            </BibleOptionsMenu>
          </HStack>
        ) : (
          <>
            <HStack className="overflow-hidden border-continuous items-center gap-[3px] pl-[10px]">
              <HStack className="overflow-hidden border-continuous">
                {planPassage ? (
                  // The plan bounds the reading, so the passage reads as a label, not a selector.
                  <Box className={bookTriggerClassName} accessibilityLabel={positionLabel}>
                    {bookTriggerContent}
                  </Box>
                ) : (
                  renderBookTrigger(
                    isSmall ? truncate(positionLabel, 10) : positionLabel,
                    positionLabel
                  )
                )}
              </HStack>
              {!isParallel && renderVersionChip(false)}
            </HStack>

            <VerseSelectorPopup bibleAtom={bibleAtom} coverage={coverage} preferCoverage>
              <AnimatedBox
                className="overflow-hidden border-continuous items-center justify-center w-[32px] h-[100%]"
                style={opacityTransitionStyle}
              >
                <FeatherIcon name="chevrons-down" size={20} style={{ opacity: 0.3 }} />
              </AnimatedBox>
            </VerseSelectorPopup>
            {!isSelectionMode && (
              <HStack className="overflow-hidden border-continuous ml-auto items-center">
                <RouteKeepButton isShort text={keptText} />
                {parallelButtons}
                {paramsButton}
                {optionsMenu}
                {hasFocusVerses && !planPassage && (
                  <TouchableBox
                    className="overflow-hidden border-continuous items-center justify-center w-[40px] h-[32px]"
                    onPress={() => actions.clearFocusVerses()}
                    accessibilityRole="button"
                    accessibilityLabel={t('accessibility.clearFocus')}
                  >
                    <FeatherIcon name="x" size={20} />
                  </TouchableBox>
                )}
              </HStack>
            )}
          </>
        )}
      </HStack>
      {headerSheets}
    </AnimatedVStack>
  )
}

export default Header
