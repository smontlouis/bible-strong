import { useSetAtom } from 'jotai/react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FadeIn, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch } from 'react-redux'
import { AnimatedBox, TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { floatingShadow } from '~common/ui/surfaces'
import { setReadingModeSettings } from '~redux/modules/user'
import { readingModeAtom } from '~state/readingMode'

const SIZE = 44

const RoundButton = ({
  label,
  active = false,
  onPress,
  children,
}: {
  label: string
  /** A switch that is on: drawn filled. */
  active?: boolean
  onPress: () => void
  children: ReactNode
}) => (
  <TouchableBox
    className={
      active
        ? 'items-center justify-center rounded-full bg-primary'
        : 'items-center justify-center rounded-full bg-reverse border border-border'
    }
    style={{ width: SIZE, height: SIZE, ...floatingShadow }}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityState={active ? { selected: true } : undefined}
    accessibilityLabel={label}
  >
    {children}
  </TouchableBox>
)

/**
 * Reading mode's three buttons, shown over the page by a tap and gone at the next one or as the
 * page turns: leave reading mode, zen (the text alone), and the page's settings.
 */
export default function ReadingModeControls({
  shown,
  zen,
  onOpenSettings,
}: {
  shown: boolean
  zen: boolean
  onOpenSettings: () => void
}) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const dispatch = useDispatch()
  const setReadingMode = useSetAtom(readingModeAtom)
  if (!shown) return null
  return (
    <AnimatedBox
      entering={FadeIn.duration(160)}
      exiting={FadeOut.duration(160)}
      className="absolute flex-row gap-[12px]"
      // Under the status bar, which reading mode leaves shown on an iPad
      style={{ top: Math.max(insets.top, 24) + 8, right: Math.max(16, insets.right + 8) }}
    >
      <RoundButton label={t('bible.readingMode.exit')} onPress={() => setReadingMode(false)}>
        <FeatherIcon name="x" size={20} color="default" />
      </RoundButton>
      <RoundButton
        label={t('bible.readingMode.zen')}
        active={zen}
        onPress={() => dispatch(setReadingModeSettings({ zen: !zen }))}
      >
        <FeatherIcon name="eye-off" size={19} color={zen ? 'reverse' : 'default'} />
      </RoundButton>
      <RoundButton label={t('bible.readingMode.settings')} onPress={onOpenSettings}>
        <Text className="font-bold text-[16px]">Aa</Text>
      </RoundButton>
    </AnimatedBox>
  )
}
