import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import type { PageBarButton } from '~common/PageBar/PageBarRow'
import { PAGE_BAR_BUTTON } from '~common/PageBar/usePageBarRoom'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { StoryMusicButton } from './storyMusic'

const INK = '#ffffff'
const PROGRESS_MAX_WIDTH = 560

export type StoryBarIcon = 'close' | 'music' | 'share' | 'page'

const FEATHER = { close: 'x', share: 'share-2', page: 'file-text' } as const

/** A button of the bar over a scene, on Android and the web: glass, like the closing ones. */
export const StoryBarButton = ({ icon, label, onPress }: PageBarButton<StoryBarIcon>) => {
  const glass = {
    width: PAGE_BAR_BUTTON,
    height: PAGE_BAR_BUTTON,
    borderRadius: PAGE_BAR_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.32)',
  } as const
  // Its panel opens from the button itself.
  if (icon === 'music')
    return (
      <View style={glass}>
        <StoryMusicButton />
      </View>
    )
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      style={glass}
    >
      <FeatherIcon name={FEATHER[icon]} size={icon === 'close' ? 20 : 17} color={INK} />
    </Pressable>
  )
}

/** Where the reader is in the day, between the buttons: its name, and one bar for each card. */
export const StoryBarProgress = ({
  kicker,
  index,
  count,
  onStep,
}: {
  /** « Verset du jour », or the title of a book's day. */
  kicker: string
  index: number
  count: number
  onStep: (step: number) => void
}) => {
  const { t } = useTranslation()
  return (
    <View
      style={{ flex: 1, maxWidth: PROGRESS_MAX_WIDTH, gap: 7 }}
      // With a screen reader, the bars move from card to card (swipe up or down).
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t('dailyReading.cardPosition', { index: index + 1, count })}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => onStep(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <Text
        numberOfLines={1}
        className="text-[11px] font-semibold uppercase tracking-[1px] text-center"
        style={{
          color: INK,
          textShadowColor: 'rgba(0,0,0,0.45)',
          textShadowRadius: 14,
          textShadowOffset: { width: 0, height: 1 },
        }}
      >
        {kicker}
      </Text>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: count }, (_, card) => (
          <ProgressBar key={card} filled={card <= index} />
        ))}
      </View>
    </View>
  )
}

/** One bar of the progress: it fills from the left when its card comes, and empties going back. */
const ProgressBar = ({ filled }: { filled: boolean }) => {
  const fill = useSharedValue(0)
  useEffect(() => {
    fill.set(
      withTiming(filled ? 1 : 0, { duration: filled ? 420 : 200, easing: Easing.out(Easing.cubic) })
    )
  }, [filled, fill])
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }))
  return (
    <View
      className="rounded-full overflow-hidden"
      style={{ flex: 1, height: 3, backgroundColor: 'rgba(255,255,255,0.35)' }}
    >
      <Animated.View
        style={[
          { position: 'absolute', inset: 0, backgroundColor: INK, transformOrigin: 'left' },
          fillStyle,
        ]}
      />
    </View>
  )
}
