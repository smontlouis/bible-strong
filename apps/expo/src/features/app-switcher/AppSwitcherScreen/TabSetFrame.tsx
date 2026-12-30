import { StyleSheet } from 'react-native'
import { useAtomValue } from 'jotai/react'
import Box, { HStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { sideBySideTabsAtom, type TabGroup } from '~state/tabs'
import useTabConstants from '../utils/useTabConstants'
import { getGridCells, type FramePart } from './gridCells'

/** Room of the frame around its Tabs. */
const FRAME_ROOM = 10
const TITLE_HEIGHT = 34
/** What the first row of a frame leaves above its Tabs. */
export const FRAME_TOP = TITLE_HEIGHT + 4

/** The cells of the grid of a group. */
export const useGridCells = ({ tabs, tables }: Pick<TabGroup, 'tabs' | 'tables'>) => {
  const isOn = useAtomValue(sideBySideTabsAtom)
  const { TABS_PER_ROW } = useTabConstants()
  // The Tabs change with each verse read: their order, much less.
  const tabIds = JSON.stringify(tabs.map(({ id }) => id))
  const sets = JSON.stringify(isOn ? (tables ?? []) : [])
  return getGridCells(JSON.parse(tabIds), JSON.parse(sets), TABS_PER_ROW)
}

/**
 * The part of the frame behind one cell. Each cell draws its own, inside the box of its preview: the
 * preview that grows to the whole screen then covers the frame, its own part included.
 */
export function TabSetFrame({ part, title }: { part: FramePart; title?: string }) {
  const { GAP, TAB_PREVIEW_WIDTH, TAB_PREVIEW_HEIGHT } = useTabConstants()
  const { isTop, isBottom, isLeft, isRight } = part
  const top = isTop ? -TITLE_HEIGHT : 0
  const left = isLeft ? -FRAME_ROOM : 0
  return (
    <>
      <Box
        className="absolute bg-light-primary"
        style={{
          pointerEvents: 'none',
          top,
          left,
          // A hair over the next cell: rounded, the edges of two of them may leave a line.
          width: TAB_PREVIEW_WIDTH - left + (isRight ? FRAME_ROOM : GAP + StyleSheet.hairlineWidth),
          height: TAB_PREVIEW_HEIGHT - top + (isBottom ? FRAME_ROOM : GAP),
          borderTopLeftRadius: isTop && isLeft ? radii.card : 0,
          borderTopRightRadius: isTop && isRight ? radii.card : 0,
          borderBottomLeftRadius: isBottom && isLeft ? radii.card : 0,
          borderBottomRightRadius: isBottom && isRight ? radii.card : 0,
        }}
      />
      {isTop && isLeft && (
        <HStack
          className="absolute items-center gap-[7px]"
          style={{
            pointerEvents: 'none',
            top: -TITLE_HEIGHT,
            left: 2,
            height: TITLE_HEIGHT,
            // The cell beside it covers what goes further.
            width: TAB_PREVIEW_WIDTH + GAP - 4,
          }}
        >
          <FeatherIcon name="columns" size={13} color="primary" />
          <Text className="text-[13px] font-bold text-link shrink" numberOfLines={1}>
            {title}
          </Text>
        </HStack>
      )}
    </>
  )
}

/** A cell that holds no Tab. In a frame, it goes on with it. */
export function EmptyCell({ part }: { part?: FramePart }) {
  const { GAP, TAB_PREVIEW_WIDTH, TAB_PREVIEW_HEIGHT } = useTabConstants()
  return (
    <Box
      style={{
        width: TAB_PREVIEW_WIDTH,
        height: part ? TAB_PREVIEW_HEIGHT : 0,
        marginBottom: part ? GAP : 0,
        marginTop: part?.isTop ? FRAME_TOP : 0,
      }}
    >
      {part && <TabSetFrame part={part} />}
    </Box>
  )
}
