import { useAtomValue } from 'jotai/react'
import { FadeIn, FadeOut } from 'react-native-reanimated'
import Box, { AnimatedBox, HStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { sideBySideTabsAtom, type TabGroup } from '~state/tabs'
import useTabConstants from '../utils/useTabConstants'
import { getTabGrid, type GridFrame } from './gridCells'

/** Room of the frame around its Tabs. */
const FRAME_ROOM = 10
const TITLE_HEIGHT = 34
/** What the first row of a frame leaves above its Tabs. */
export const FRAME_TOP = TITLE_HEIGHT + 4

/** The grid of a group: its cells, and the frames behind them. */
export const useTabGrid = ({ tabs, tables }: Pick<TabGroup, 'tabs' | 'tables'>) => {
  const isOn = useAtomValue(sideBySideTabsAtom)
  const { TABS_PER_ROW } = useTabConstants()
  // The Tabs change with each verse read: their order, much less.
  const tabIds = JSON.stringify(tabs.map(({ id }) => id))
  const sets = JSON.stringify(isOn ? (tables ?? []) : [])
  return getTabGrid(JSON.parse(tabIds), JSON.parse(sets), TABS_PER_ROW)
}

/**
 * The frames of a grid, at the end of its header: under every cell, whether still, moving after a Tab
 * was closed, or growing to the whole screen.
 */
export function TabSetFrames({ frames, tabs }: { frames: GridFrame[]; tabs: TabGroup['tabs'] }) {
  return (
    <Box className="overflow-visible h-[0px]" style={{ pointerEvents: 'none' }}>
      {frames.map(frame => (
        <TabSetFrame key={frame.key} frame={frame} title={tabs[frame.firstTabIndex]?.title} />
      ))}
    </Box>
  )
}

function TabSetFrame({ frame, title }: { frame: GridFrame; title?: string }) {
  const { GAP, TABS_PER_ROW, TAB_PREVIEW_WIDTH, TAB_PREVIEW_HEIGHT } = useTabConstants()
  const row = TAB_PREVIEW_HEIGHT + GAP
  return (
    <AnimatedBox
      className="absolute bg-light-primary"
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      style={{
        top: frame.rowsAbove * row + frame.framesAbove * FRAME_TOP + FRAME_TOP - TITLE_HEIGHT,
        left: -FRAME_ROOM,
        width: TABS_PER_ROW * (TAB_PREVIEW_WIDTH + GAP) - GAP + 2 * FRAME_ROOM,
        height: TITLE_HEIGHT + frame.rows * row - GAP + FRAME_ROOM,
        borderRadius: radii.card,
        // With its Tabs, which go to their new places in as much time.
        transitionProperty: ['top', 'height'],
        transitionDuration: 300,
        transitionTimingFunction: 'ease-in-out',
      }}
    >
      <HStack
        className="items-center gap-[7px]"
        style={{ height: TITLE_HEIGHT, paddingHorizontal: FRAME_ROOM + 2 }}
      >
        <FeatherIcon name="columns" size={13} color="primary" />
        <Text className="text-[13px] font-bold text-link shrink" numberOfLines={1}>
          {title}
        </Text>
      </HStack>
    </AnimatedBox>
  )
}
