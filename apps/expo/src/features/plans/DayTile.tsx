import type { ViewStyle } from 'react-native'
import type { ReactNode } from 'react'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import Text from '~common/ui/Text'

/**
 * A day as a rounded tile, the shape the plans give every day: the reading days chosen when
 * creating a plan, the days of a plan in progress. The chosen one is filled with the primary
 * colour, the others stand in a light grey well.
 */
export const DayTile = ({
  selected,
  className,
  style,
  children,
}: {
  selected: boolean
  style?: ViewStyle
  /** A width, or a state of the day (a ring, a colour) on top of the grey well. */
  className?: string
  children: ReactNode
}) => (
  <Box
    className={twMerge(
      'h-[64px] rounded-[16px] border-continuous items-center justify-center gap-[6px] bg-light-grey',
      className,
      selected && 'bg-primary border-primary'
    )}
    style={style}
  >
    {children}
  </Box>
)

/** The name of a day in its tile: white on the chosen one. */
export const DayTileText = ({
  selected,
  className,
  children,
}: {
  selected: boolean
  className?: string
  children: ReactNode
}) => (
  <Text
    className={twMerge('font-bold text-[16px] text-grey', className, selected && 'text-white')}
    style={{ fontVariant: ['tabular-nums'] }}
  >
    {children}
  </Text>
)

/** The dot under a chosen day. */
export const DayTileDot = ({ selected }: { selected: boolean }) => (
  <Box className={twMerge('w-[6px] h-[6px] rounded-full', selected && 'bg-white')} />
)
