import Box from '~common/ui/Box'
import Text from '~common/ui/Text'

/** One key as printed on the keyboard: a mark set in the card, so radius 4 on the page's ground. */
const Keycap = ({ label }: { label: string }) => (
  <Box className="min-w-[24px] h-[24px] px-[6px] rounded-[4px] bg-canvas items-center justify-center">
    <Text className="text-[12px]" style={{ fontVariant: ['tabular-nums'] }}>
      {label}
    </Text>
  </Box>
)

export default Keycap
