import { useRouter } from 'expo-router'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'
import type { SheetRef } from '~common/sheet'
import { HStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { createMorphologyLegendRoute } from '~features/lexique/morphologyLegend'

/** Under the display modes that show morphology codes: the legend of their abbreviations. */
const MorphologyLegendLink = ({
  sheetRef,
  onClose,
}: {
  sheetRef?: RefObject<SheetRef | null>
  onClose?: () => void
}) => {
  const router = useRouter()
  const { t } = useTranslation()

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t('morphologyLegend.title')}
      onPress={() => {
        const open = () => router.push(createMorphologyLegendRoute())
        onClose?.()
        // The legend is a form sheet: it waits for this sheet to be gone (at once when inline).
        if (sheetRef?.current) sheetRef.current.dismissThen(open)
        else open()
      }}
      style={({ pressed }) => ({
        alignSelf: 'center',
        minHeight: 44,
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <HStack className="items-center gap-[6px]">
        <FeatherIcon name="help-circle" size={15} color="link" />
        <Text className="text-link font-bold text-[14px]">{t('morphologyLegend.title')}</Text>
      </HStack>
    </Pressable>
  )
}

export default MorphologyLegendLink
