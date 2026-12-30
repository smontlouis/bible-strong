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
  TimelineTab,
  visibleTabIdsAtom,
} from '../../../state/tabs'
import { useAppSwitcherContext } from '../AppSwitcherContext'
import NewTabScreen from './NewTab/NewTabScreen'
import { useResponsiveWorkspace } from '../utils/useResponsiveWorkspace'
import { useWorkspaceHeaderInset, WorkspaceHeaderInsetProvider } from '../workspaceHeaderInset'
import { HeaderSurfaceProvider, type HeaderSurface } from '../headerSurface'
import { TabColumnWidthProvider } from '../tabColumnWidth'
import { TAB_COLUMN_GAP, TAB_STRIP_HEIGHT } from '~state/tabTables'
import useScrollToActiveTab from '../utils/useScrollToActiveTab'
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

/** In pixels: `start` and `end` from the reader's left edge, the others from their own. */
type Frame = { start: number; end: number; top: number; bottom: number }

const isSameFrame = (a: Frame, b: Frame | undefined) =>
  a.start === b?.start && a.end === b.end && a.top === b.top && a.bottom === b.bottom

const TabScreen = ({ tabAtom, ref }: TabScreenProps) => {
  const tab = useAtomValue(tabAtom)
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const columns = useAtomValue(tabColumnsAtom)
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
  // Out of sight for a while (reading mode beside it), it keeps the width it had: its text laid out
  // again would lose the reader's place.
  const [lastFrame, setLastFrame] = useState<Frame>()
  // Two columns share the gap between them.
  const gapBefore = column && column.start > 0 ? TAB_COLUMN_GAP / 2 : 0
  const gapAfter = column && column.end < 1 ? TAB_COLUMN_GAP / 2 : 0
  // The names of the Tabs that take turns in this place stand above it.
  const roomAbove = column?.strip
    ? TAB_STRIP_HEIGHT
    : column && column.top > 0
      ? TAB_COLUMN_GAP / 2
      : 0
  const roomBelow = column && column.bottom < 1 ? TAB_COLUMN_GAP / 2 : 0
  const frame: Frame | undefined = column && {
    start: Math.round(column.start * readerWidth) + gapBefore,
    end: Math.round(column.end * readerWidth) - gapAfter,
    top: Math.round(column.top * readerHeight) + roomAbove,
    bottom: Math.round((1 - column.bottom) * readerHeight) + roomBelow,
  }
  if (frame && !isSameFrame(frame, lastFrame)) setLastFrame(frame)
  const hiddenFrame = isVisible ? undefined : lastFrame
  const left = hiddenFrame
    ? (`${hiddenFrame.start}px` as unknown as `${number}%`)
    : gapBefore
      ? (`calc(${column!.start * 100}% + ${gapBefore}px)` as unknown as `${number}%`)
      : 0
  const right = hiddenFrame
    ? (`calc(100% - ${hiddenFrame.end}px)` as unknown as `${number}%`)
    : gapAfter
      ? (`calc(${(1 - column!.end) * 100}% + ${gapAfter}px)` as unknown as `${number}%`)
      : 0
  const columnFrame = frame ?? hiddenFrame
  const top = columnFrame?.top ?? 0
  const bottom = columnFrame?.bottom ?? 0
  // The sidebar's button stands over the first column only.
  const headerInset = useWorkspaceHeaderInset()
  const columnHeaderInset =
    columnFrame && (columnFrame.start > 0 || columnFrame.top > 0) ? 0 : headerInset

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
        dataSet={{ tabSurface: tabId, ...(isVisible && !isActive && { tabBeside: 'true' }) }}
        // Alone on screen, it needs no frame to be told from others.
        isLead={leadTabId === tabId && visibleTabIds.length > 1}
        accessibilityElementsHidden={!isAccessibilityVisible}
        importantForAccessibility={isAccessibilityVisible ? 'auto' : 'no-hide-descendants'}
      >
        <TabCommandContext.Provider value={tab.id}>
          <WorkspaceHeaderInsetProvider value={columnHeaderInset}>
            <TabColumnWidthProvider value={columnFrame && columnFrame.end - columnFrame.start}>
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
