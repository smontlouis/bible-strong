import Box, { HStack } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { useTheme } from '~themes/ThemeProvider'

import { CELL_RADIUS } from './BibleMapParts'
import { CELL } from './bibleMapLayout'
import { elsewhereColor } from './journeyColors'

/** What the pale squares are, in « Lecture » and « Série »: one of them, and how many there are. */
export const ElsewhereLegend = ({ label }: { label: string }) => {
  const theme = useTheme()
  return (
    <HStack className="items-center gap-[7px]">
      <Box
        style={{
          width: CELL,
          height: CELL,
          borderRadius: CELL_RADIUS,
          backgroundColor: elsewhereColor(theme),
        }}
      />
      <Text className="text-[13px] text-grey">{label}</Text>
    </HStack>
  )
}
