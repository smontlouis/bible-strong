import { TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import type { TabItem } from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors } from '~themes/universeColors'
import TabIcon from '../utils/getIconByTabType'

/** The way from a tool's search to the tool's own page, in the native search sheet. */
export default function ToolLandingRow({
  type,
  label,
  onPress,
}: {
  type: TabItem['type']
  label: string
  onPress: () => void
}) {
  const theme = useTheme()
  const colors = resolveUniverseColors(theme.colors, type)
  return (
    <TouchableBox
      testID="tool-landing-row"
      accessibilityRole="button"
      accessibilityLabel={label}
      activeOpacity={0.7}
      onPress={onPress}
      className="overflow-hidden border-continuous flex-row items-center gap-[10px] rounded-[12px] px-[12px] min-h-[48px]"
      style={{ backgroundColor: colors.background }}
    >
      <TabIcon type={type} size={20} />
      <Text className="flex-1 text-[15px] font-medium" style={{ color: colors.foreground }}>
        {label}
      </Text>
      <FeatherIcon name="chevron-right" size={18} color={colors.foreground} />
    </TouchableBox>
  )
}
