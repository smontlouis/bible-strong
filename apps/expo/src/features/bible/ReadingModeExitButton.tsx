import { useSetAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { floatingShadow } from '~common/ui/surfaces'
import { readingModeAtom } from '~state/readingMode'

const SIZE = 44

/** Reading mode's one control: a discreet button in the bottom left corner that leaves it. */
export default function ReadingModeExitButton() {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const setReadingMode = useSetAtom(readingModeAtom)
  return (
    <TouchableBox
      className="absolute items-center justify-center rounded-full bg-reverse border border-border"
      style={{
        left: Math.max(16, insets.left),
        bottom: Math.max(12, insets.bottom),
        width: SIZE,
        height: SIZE,
        opacity: 0.85,
        ...floatingShadow,
      }}
      onPress={() => setReadingMode(false)}
      accessibilityRole="button"
      accessibilityLabel={t('bible.readingMode.exit')}
    >
      <FeatherIcon name="corner-up-left" size={20} color="tertiary" />
    </TouchableBox>
  )
}
