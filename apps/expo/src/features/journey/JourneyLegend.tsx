import Box, { HStack } from '~common/ui/Box'
import Text from '~common/ui/Text'

import { CELL_RADIUS } from './BibleMapParts'
import { CELL } from './bibleMapLayout'

/** What a square means: its label, and its colour, filled or only outlined. */
export type LegendItem = { label: string; color?: string; outlined?: boolean }

/**
 * What the squares of « Lecture » and « Série » mean, one of each beside its
 * name. On the card that holds them: their colours are made for its ground.
 */
export const JourneyLegend = ({ items }: { items: LegendItem[] }) => (
  <HStack className="flex-wrap gap-x-[16px] gap-y-[6px]">
    {items.map(({ label, color, outlined }) => (
      <HStack key={label} className="items-center gap-[6px]">
        <Box
          style={{
            width: CELL,
            height: CELL,
            borderRadius: CELL_RADIUS,
            ...(outlined ? { borderWidth: 1, borderColor: color } : { backgroundColor: color }),
          }}
        />
        <Text className="text-[13px] text-grey">{label}</Text>
      </HStack>
    ))}
  </HStack>
)
