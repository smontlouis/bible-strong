import { Image } from 'expo-image'
import { useAtomValue, useSetAtom } from 'jotai/react'
import type { StyleProp, ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isFullScreenBibleAtom } from 'src/state/app'
import { useTabStripHeight } from '~features/app-switcher/BottomTabBar/useTabStripHeight'
import { TAB_ICON_SIZE } from '~features/app-switcher/utils/constants'
import { useBibleAudioMiniPlayerHeight } from '~features/bible-audio/ui/useBibleAudioMiniPlayerHeight'
import { useTranslation } from 'react-i18next'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { isOnboardingCompletedAtom, onboardingOnScreenAtom } from '~features/onboarding/atom'
import useLanguage from '~helpers/useLanguage'
import { newsCoverSource } from './newsCovers'
import { newsText } from './newsLogic'
import { openNewsMessageAtom } from './newsStore'
import { useMarkNewsSeen, useMessageToOffer } from './useNews'

/**
 * The latest unseen message, offered as a small card: above the tab bar on a phone, in the
 * sidebar on a wide screen. A tap opens it whole; the cross sets it aside, on the page.
 */
export default function NewsMessagePeek({
  floating = false,
  style,
}: {
  /** Over the page, with the one shadow of what floats; otherwise in the flow. */
  floating?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const { t } = useTranslation()
  const lang = useLanguage()
  const message = useMessageToOffer()
  const onboardingCompleted = useAtomValue(isOnboardingCompletedAtom)
  const onboardingOnScreen = useAtomValue(onboardingOnScreenAtom)
  const openMessage = useSetAtom(openNewsMessageAtom)
  const markSeen = useMarkNewsSeen()
  if (!message || !onboardingCompleted || onboardingOnScreen) return null

  const title = message.title ? newsText(message.title, lang) : ''
  const coverSource = newsCoverSource(message.cover)
  return (
    <HStack
      className={
        floating
          ? 'overflow-hidden border-continuous bg-surface-raised'
          : 'overflow-hidden border-continuous bg-surface'
      }
      style={[{ borderRadius: radii.card }, floating ? floatingShadow : null, style]}
    >
      <TouchableBox
        className="flex-1 flex-row items-stretch"
        onPress={() => openMessage(message.id)}
        accessibilityRole="button"
        accessibilityLabel={`${t('news.message')}, ${title}`}
        accessibilityHint={t('news.readMessage')}
      >
        {coverSource ? (
          <Image
            source={coverSource}
            contentFit="cover"
            contentPosition="top"
            style={{ width: 68, minHeight: 68 }}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Box className="w-[52px] items-center justify-center bg-light-primary">
            <FeatherIcon name="star" size={20} color="primary" />
          </Box>
        )}
        <Box className="flex-1 px-[12px] py-[10px] justify-center">
          <Text className="text-[15px] font-bold leading-[20px]" numberOfLines={2}>
            {title}
          </Text>
          <Text className="text-link text-[13px] mt-[2px]">{t('news.readMessage')}</Text>
        </Box>
      </TouchableBox>
      <TouchableBox
        className="w-[40px] items-center pt-[10px]"
        onPress={() => markSeen([message])}
        accessibilityRole="button"
        accessibilityLabel={t('news.dismissMessage')}
      >
        <FeatherIcon name="x" size={16} color="grey" />
      </TouchableBox>
    </HStack>
  )
}

/** On a phone, the card floats just above the tab bar, and leaves with it in full screen. */
export function TabBarNewsMessagePeek() {
  const insets = useSafeAreaInsets()
  const miniPlayerHeight = useBibleAudioMiniPlayerHeight()
  const tabStripHeight = useTabStripHeight()
  const isFullScreenBible = useAtomValue(isFullScreenBibleAtom)
  if (isFullScreenBible) return null
  return (
    <Box
      // Strobi's bubble keeps the right corner above the bar.
      className="absolute left-[12px] right-[72px] items-start"
      style={{ bottom: TAB_ICON_SIZE + tabStripHeight + miniPlayerHeight + insets.bottom + 10 }}
      pointerEvents="box-none"
    >
      <NewsMessagePeek floating style={{ width: '100%', maxWidth: 440 }} />
    </Box>
  )
}
