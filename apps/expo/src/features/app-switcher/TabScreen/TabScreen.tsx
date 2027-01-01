import { TabCommandContext } from '~common/useTabCommands'
import { PrimitiveAtom } from 'jotai/vanilla'
import { useAtomValue } from 'jotai/react'
import React, { memo, Ref, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated'
import { runOnJS } from 'react-native-worklets'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import BibleTabScreen from '~features/bible/BibleTabScreen'
import CompareVersesTabScreen from '~features/bible/CompareVersesTabScreen'
import StrongTabScreen from '~features/lexique/StrongTabScreen'
import CommentariesTabScreen from '~features/commentaries/CommentariesTabScreen'
import CommentaryResourceTabScreen from '~features/commentaries/CommentaryResourceTabScreen'
import InvalidCommentaryTabScreen from '~features/commentaries/InvalidCommentaryTabScreen'
import { isValidCommentaryVerse } from '~features/commentaries/commentaryTabValidation'
import DictionaryTabScreen from '~features/dictionnary/DictionaryTabScreen'
import NaveTabScreen from '~features/nave/NaveTabScreen'
import { NotesTabScreen } from '~features/notes'
import PlanTabScreen from '~features/plans/PlanTabScreen'
import SearchTabScreen from '~features/search/SearchTabScreen'
import StudiesTabScreen from '~features/studies/StudiesTabScreen'
import TimelineTabScreen from '~features/timeline/TimelineTabScreen'
import {
  activeTabIdAtom,
  BibleTab,
  appSwitcherModeAtom,
  CommentaryTab,
  CommentaryResourceTab,
  CompareTab,
  DictionaryTab,
  NaveTab,
  NewTab,
  NotesTab,
  PlanTab,
  leadTabIdAtom,
  readerHeightAtom,
  readerWidthAtom,
  SearchTab,
  StrongTab,
  StudyTab,
  TabItem,
  tabColumnsAtom,
  tabWindowsAtom,
  TimelineTab,
  visibleTabIdsAtom,
} from '../../../state/tabs'
import { useAppSwitcherContext } from '../AppSwitcherContext'
import NewTabScreen from './NewTab/NewTabScreen'
import { useResponsiveWorkspace } from '../utils/useResponsiveWorkspace'
import {
  useWorkspaceHeaderInset,
  WORKSPACE_SIDEBAR_BUTTON_HEIGHT,
  WorkspaceHeaderInsetProvider,
} from '../workspaceHeaderInset'
import { HeaderSurfaceProvider, type HeaderSurface } from '../headerSurface'
import { TabColumnWidthProvider } from '../tabColumnWidth'
import { TAB_COLUMN_GAP } from '~state/tabTables'
import { getColumnFrame, type TabFrame } from '~state/tabWindows'
import useScrollToActiveTab from '../utils/useScrollToActiveTab'
import HiddenTabGuard from './HiddenTabGuard'
import TabPages from './TabPages'
import TabScreenWrapper from './TabScreenWrapper'
import { useSafeAreaFrame } from 'react-native-safe-area-context'
const renderTabComponent = (tab: TabItem, tabAtom: PrimitiveAtom<TabItem>) => {
  switch (tab.type) {
    case 'bible':
      return <BibleTabScreen bibleAtom={tabAtom as PrimitiveAtom<BibleTab>} />
    case 'compare':
      return <CompareVersesTabScreen compareAtom={tabAtom as PrimitiveAtom<CompareTab>} />
    case 'strong':
      return <StrongTabScreen strongAtom={tabAtom as PrimitiveAtom<StrongTab>} />
    case 'nave':
      return <NaveTabScreen naveAtom={tabAtom as PrimitiveAtom<NaveTab>} />
    case 'dictionary':
      return <DictionaryTabScreen dictionaryAtom={tabAtom as PrimitiveAtom<DictionaryTab>} />
    case 'commentary':
      return isValidCommentaryVerse(tab.data?.verse) ? (
        <CommentariesTabScreen commentaryAtom={tabAtom as PrimitiveAtom<CommentaryTab>} />
      ) : (
        <InvalidCommentaryTabScreen tabAtom={tabAtom} />
      )
    case 'commentary-resource':
      return (
        <CommentaryResourceTabScreen
          commentaryAtom={tabAtom as PrimitiveAtom<CommentaryResourceTab>}
        />
      )
    case 'search':
      return <SearchTabScreen searchAtom={tabAtom as PrimitiveAtom<SearchTab>} />
    case 'new':
      return <NewTabScreen newAtom={tabAtom as PrimitiveAtom<NewTab>} />
    case 'study':
      return <StudiesTabScreen studyAtom={tabAtom as PrimitiveAtom<StudyTab>} />
    case 'notes':
      return <NotesTabScreen notesAtom={tabAtom as PrimitiveAtom<NotesTab>} />
    case 'plan':
      return <PlanTabScreen planAtom={tabAtom as PrimitiveAtom<PlanTab>} />
    case 'timeline':
      return <TimelineTabScreen timelineAtom={tabAtom as PrimitiveAtom<TimelineTab>} />
  }
}

export type TabScreenProps = {
  tabAtom: PrimitiveAtom<TabItem>
  ref?: Ref<View>
}

const isSameFrame = (a: TabFrame, b: TabFrame | undefined) =>
  a.left === b?.left && a.top === b.top && a.width === b.width && a.height === b.height

/** Under what the workspace floats over the reader, above the columns and their edges. */
export const TAB_WINDOW_LEVEL = 6

const TabScreen = ({ tabAtom, ref }: TabScreenProps) => {
  const tab = useAtomValue(tabAtom)
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const columns = useAtomValue(tabColumnsAtom)
  const windows = useAtomValue(tabWindowsAtom)
  const readerWidth = useAtomValue(readerWidthAtom)
  const readerHeight = useAtomValue(readerHeightAtom)
  const leadTabId = useAtomValue(leadTabIdAtom)
  const appSwitcherMode = useAtomValue(appSwitcherModeAtom)
  const { height: HEIGHT } = useSafeAreaFrame()
  const { activeTabScreen } = useAppSwitcherContext()
  const scrollToActiveTab = useScrollToActiveTab()

  const isWide = useResponsiveWorkspace()
  const tabId = tab.id
  const isActive = useAtomValue(activeTabIdAtom) === tabId
  const isVisible = visibleTabIds.includes(tabId)
  const isAccessibilityVisible = appSwitcherMode === 'view' && isVisible
  // Side by side with others on the web (ADR-0137): the Tab only changes place, it stays mounted.
  const column = columns?.find(candidate => candidate.tabId === tabId)
  const tabWindow = windows.find(candidate => candidate.tabId === tabId)
  // Out of sight for a while (reading mode beside it, put away), it keeps the width it had: its
  // text laid out again would lose the reader's place.
  const [lastFrame, setLastFrame] = useState<TabFrame>()
  const reader = { width: readerWidth, height: readerHeight }
  const frame = tabWindow?.frame ?? (column && getColumnFrame(column, reader))
  if (frame && !isSameFrame(frame, lastFrame)) setLastFrame(frame)
  const hiddenFrame = isVisible ? undefined : lastFrame
  const place = frame ?? hiddenFrame
  // A column follows the reader's width without waiting for it to be measured again.
  const isLaid = !!column && !tabWindow
  const pixels = (left: number) => `${left}px` as unknown as `${number}%`
  const share = (value: number, gap: number) =>
    `calc(${value * 100}% + ${gap}px)` as unknown as `${number}%`
  const left = isLaid
    ? column.start > 0
      ? share(column.start, TAB_COLUMN_GAP / 2)
      : 0
    : place
      ? pixels(place.left)
      : 0
  const right = isLaid
    ? column.end < 1
      ? share(1 - column.end, TAB_COLUMN_GAP / 2)
      : 0
    : place
      ? (`calc(100% - ${place.left + place.width}px)` as unknown as `${number}%`)
      : 0
  const top = place?.top ?? 0
  const bottom = place ? readerHeight - place.top - place.height : 0
  const zIndex = tabWindow ? TAB_WINDOW_LEVEL + 2 * tabWindow.level : 0
  // The sidebar's button stands over the first column only, and over a window in its corner.
  const headerInset = useWorkspaceHeaderInset()
  const columnHeaderInset =
    place && place.top >= (tabWindow ? WORKSPACE_SIDEBAR_BUTTON_HEIGHT : 1)
      ? 0
      : Math.max(0, headerInset - (place?.left ?? 0))

  const tabComponent = renderTabComponent(tab, tabAtom)
  const surface: HeaderSurface = { kind: 'tab', tabId }

  // Scroll to active tab in background when this tab becomes visible
  useAnimatedReaction(
    () => activeTabScreen.tabId.get() === tabId,
    (isActive, wasActive) => {
      if (!isWide && isActive && !wasActive) {
        runOnJS(scrollToActiveTab)()
      }
    }
  )

  const imageStyles = useAnimatedStyle(() => {
    return {
      position: 'absolute',
      top,
      left,
      right,
      bottom,
      // Given back to 0 on the way down: a style left out keeps its last value.
      ...(readerWidth > 0 && { zIndex }),
      opacity: isWide ? (isVisible ? 1 : 0) : activeTabScreen.opacity.get(),
      pointerEvents: isWide && !isVisible ? 'none' : 'auto',
      transform: [
        {
          translateY: (isWide ? isVisible : activeTabScreen.tabId.get() === tabId) ? 0 : HEIGHT,
        },
      ],
    }
  })

  if (tabComponent) {
    return (
      <TabScreenWrapper
        style={imageStyles}
        ref={ref}
        // Printing takes the active Tab, not the one shown beside it (markForPrint.ts)
        dataSet={{
          tabSurface: tabId,
          ...(isVisible && !isActive && { tabBeside: 'true' }),
          ...(tabWindow && { tabWindow: 'true' }),
        }}
        isWindow={!!tabWindow}
        // Alone on screen, it needs no frame to be told from others.
        isLead={leadTabId === tabId && visibleTabIds.length > 1}
        accessibilityElementsHidden={!isAccessibilityVisible}
        importantForAccessibility={isAccessibilityVisible ? 'auto' : 'no-hide-descendants'}
      >
        <HiddenTabGuard tabId={tabId} isHidden={isWide && !isVisible} />
        <TabCommandContext.Provider value={tab.id}>
          <WorkspaceHeaderInsetProvider value={columnHeaderInset}>
            <TabColumnWidthProvider value={place?.width}>
              <HeaderSurfaceProvider value={surface}>
                <TabPages tab={tab} tabAtom={tabAtom} renderTab={renderTabComponent}>
                  {tabComponent}
                </TabPages>
              </HeaderSurfaceProvider>
            </TabColumnWidthProvider>
          </WorkspaceHeaderInsetProvider>
        </TabCommandContext.Provider>
      </TabScreenWrapper>
    )
  }

  return (
    <TabScreenWrapper
      style={imageStyles}
      ref={ref}
      accessibilityElementsHidden={!isAccessibilityVisible}
      importantForAccessibility={isAccessibilityVisible ? 'auto' : 'no-hide-descendants'}
    >
      <Box
        className="overflow-hidden border-continuous flex-[1] bg-reverse items-center justify-center"
        style={StyleSheet.absoluteFill}
      >
        <Text>{tab.title} - need component</Text>
      </Box>
    </TabScreenWrapper>
  )
}

export default memo(TabScreen)
