import { useTranslation } from 'react-i18next'
import { ScrollView, useWindowDimensions } from 'react-native'
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Box, { HStack } from '~common/ui/Box'
import Button from '~common/ui/Button'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import { floatingShadow, radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { assistantAvailable } from '~features/study-assistant/assistantConfig'
import { titleFontStyle } from '~themes/styleValues'
import { useTheme as useStylingTheme } from '~themes/ThemeProvider'
import OnboardingStrobi from './abel/OnboardingStrobi'
import { OFFLINE_SETUP_HEADER_TOP_OFFSET } from './offlineSetupPresentation'
import { tapHaptic } from './onboardingHaptics'

const STROBI_SIZE = 72

/** What the app gives everyone, one short row each (2026-12-01). */
const FREE_ROWS = [
  { icon: 'book-open', key: 'onboarding.free.rowBibles' },
  { icon: 'edit-3', key: 'onboarding.free.rowNotes' },
  { icon: 'sun', key: 'onboarding.free.rowPlans' },
  { icon: 'download', key: 'onboarding.free.rowOffline' },
] as const

/**
 * After the tour, before the choice of reading online or offline: everything shown is free, and
 * Strobi comes on top of it for whoever wants it, a few questions a day or without limit with
 * Premium. Nothing is sold here: the reader meets Premium later, where Strobi stops or a sheet is
 * Premium's.
 */
const FreeWithStrobi = ({ onContinue }: { onContinue: () => void }) => {
  const { t } = useTranslation()
  const stylingTheme = useStylingTheme()
  const insets = useSafeAreaInsets()
  const viewport = useWindowDimensions()
  const reduceMotion = useReducedMotion()
  const contentWidth = Math.min(350, viewport.width - 40)
  const entering = (delay: number) =>
    reduceMotion ? undefined : FadeInUp.duration(420).delay(delay).springify()

  return (
    <ScrollView
      className="flex-1 bg-light-grey"
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: insets.top + OFFLINE_SETUP_HEADER_TOP_OFFSET,
        paddingBottom: Math.max(insets.bottom, 18) + 24,
      }}
      showsVerticalScrollIndicator={false}
    >
      <Box style={{ width: contentWidth }}>
        <Animated.View entering={entering(0)}>
          <HStack className="items-end gap-[10px]">
            <Box style={{ width: STROBI_SIZE, height: STROBI_SIZE }}>
              <OnboardingStrobi state="proud" lookAt={[0.15, -0.75]} size={STROBI_SIZE} />
            </Box>
            <Box
              className="mb-[34px] flex-1 bg-reverse rounded-[16px] px-[16px] py-[12px]"
              style={{ borderBottomLeftRadius: radii.mark, ...floatingShadow }}
            >
              <Text
                accessibilityRole="header"
                className="text-[24px] leading-[28px]"
                style={titleFontStyle(stylingTheme)}
              >
                {t('onboarding.free.title')}
              </Text>
            </Box>
          </HStack>
        </Animated.View>

        <Animated.View entering={entering(120)}>
          <Card className="mt-[28px] p-[16px] gap-[12px]">
            <HStack className="items-center justify-between gap-[8px]">
              <Text className="text-[19px]" style={{ fontFamily: 'Literata Book' }}>
                Bible Strong
              </Text>
              <Box className="bg-light-primary rounded-full px-[9px] py-[3px]">
                <Text className="text-link text-[12px] font-bold">
                  {t('onboarding.free.badge')}
                </Text>
              </Box>
            </HStack>
            {FREE_ROWS.map(row => (
              <HStack key={row.key} className="items-center gap-[12px]">
                <FeatherIcon name={row.icon} size={18} color="primary" />
                <Text className="flex-1 text-[15px] leading-[20px]">{t(row.key)}</Text>
              </HStack>
            ))}
          </Card>
        </Animated.View>

        {assistantAvailable && (
          <Animated.View entering={entering(220)}>
            <Card className="mt-[12px] p-[16px] gap-[8px]">
              <HStack className="items-center justify-between gap-[8px]">
                <Text className="text-[19px]" style={{ fontFamily: 'Literata Book' }}>
                  Strobi
                </Text>
                <Text className="text-tertiary text-[13px]">
                  {t('onboarding.free.strobiBadge')}
                </Text>
              </HStack>
              <Text className="text-[15px] leading-[21px]">{t('onboarding.free.strobiText')}</Text>
              <Text className="text-tertiary text-[13px] leading-[18px]">
                {t('onboarding.free.strobiOffer')}
              </Text>
            </Card>
          </Animated.View>
        )}

        <Animated.View entering={entering(320)} className="mt-[24px]">
          <Button
            fullWidth
            onPress={() => {
              tapHaptic()
              onContinue()
            }}
          >
            {t('onboarding.free.continue')}
          </Button>
        </Animated.View>
      </Box>
    </ScrollView>
  )
}

export default FreeWithStrobi
