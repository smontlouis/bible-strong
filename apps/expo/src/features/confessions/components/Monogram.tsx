import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

/** A tradition's two letters in a tile, as an icon tile holds an icon. */
const Monogram = ({ letters, large = false }: { letters: string; large?: boolean }) => {
  const { colors } = useTheme()
  const size = large ? 48 : 30
  return (
    <Box
      className={twMerge('items-center justify-center', large ? 'rounded-[12px]' : 'rounded-[8px]')}
      style={{ width: size, height: size, backgroundColor: colorWithOpacity(colors.primary, 0.12) }}
    >
      <Text className={twMerge('font-semibold text-link', large ? 'text-[17px]' : 'text-[12px]')}>
        {letters}
      </Text>
    </Box>
  )
}

export default Monogram
