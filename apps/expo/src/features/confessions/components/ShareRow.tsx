import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Box, { HStack, TouchableBox, VStack } from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { formatShare } from '../confessionsLogic'

/** Where a share row's text starts, past its percentage: the start of the hairline beneath it. */
export const SHARE_ROW_TEXT_INSET = 74

type ShareRowProps = {
  share: number | null
  atLeast?: boolean
  title: string
  subtitle?: string
  /** The row of the tradition the reader looks from. */
  highlighted?: boolean
} & (
  | { onPress: () => void; children?: never; initiallyOpen?: never }
  | { onPress?: never; children: ReactNode; initiallyOpen?: boolean }
)

/**
 * One position, one tradition or one doctrine, with its share of Christians on the left and a band
 * of that width behind the row. A row with children opens in place; a row with `onPress` leads on.
 */
const ShareRow = ({
  share,
  atLeast,
  title,
  subtitle,
  highlighted,
  onPress,
  children,
  initiallyOpen,
}: ShareRowProps) => {
  const { i18n } = useTranslation()
  const { colors } = useTheme()
  const [open, setOpen] = useState(!!initiallyOpen)
  const expandable = children != null
  const label = formatShare(share, i18n.language, atLeast)
  return (
    <VStack>
      <TouchableBox
        onPress={expandable ? () => setOpen(value => !value) : onPress}
        accessibilityLabel={`${label}, ${title}${subtitle ? `, ${subtitle}` : ''}`}
        accessibilityState={expandable ? { expanded: open } : undefined}
        className="flex-row items-center"
      >
        <Box
          pointerEvents="none"
          className="absolute left-0 top-0 bottom-0"
          style={{
            width: `${share ? Math.min(100, share) : 0}%`,
            backgroundColor: colorWithOpacity(colors.primary, highlighted ? 0.22 : 0.1),
          }}
        />
        <Text
          className={twMerge(
            'w-[62px] pl-[14px] text-[15px] font-semibold',
            highlighted ? 'text-link' : undefined
          )}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {label}
        </Text>
        <VStack className="flex-1 py-[12px] pr-[8px] gap-[2px]">
          <Text className={twMerge('text-[15px] leading-[20px]', highlighted && 'font-semibold')}>
            {title}
          </Text>
          {subtitle ? (
            <Text className="text-[13px] leading-[18px] text-grey">{subtitle}</Text>
          ) : null}
        </VStack>
        <Box className="pr-[12px]">
          <FeatherIcon
            name={expandable ? (open ? 'chevron-up' : 'chevron-down') : 'chevron-right'}
            size={18}
            color="grey"
          />
        </Box>
      </TouchableBox>
      {expandable && open ? (
        <Box
          className="pt-[10px] pb-[14px] pr-[16px]"
          style={{ paddingLeft: SHARE_ROW_TEXT_INSET - 12 }}
        >
          {children}
        </Box>
      ) : null}
    </VStack>
  )
}

export default ShareRow

const SHARE_METER_MIN_WIDTH = 12

/** A stacked bar of a doctrine's positions, the widest first, fading as they shrink. */
export const ShareMeter = ({ shares }: { shares: number[] }) => {
  const { colors } = useTheme()
  return (
    <HStack className="h-[8px] gap-[4px] mt-[8px]">
      {shares.map((share, index) => (
        <Box
          key={index}
          className="rounded-full"
          style={{
            // A small share stays visible: every segment keeps a minimum width.
            flexGrow: share,
            flexBasis: 0,
            minWidth: SHARE_METER_MIN_WIDTH,
            backgroundColor: colorWithOpacity(colors.primary, Math.max(0.25, 1 - index * 0.25)),
          }}
        />
      ))}
    </HStack>
  )
}
