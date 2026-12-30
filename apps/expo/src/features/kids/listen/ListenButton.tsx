// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Pressable, type ViewStyle } from 'react-native'

import { AnimatedBox } from '~common/ui/Box'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'

import { cardShadow, KIDS } from '../kidsTheme'
import { KidsIcon, KidsText, PremiumStar, ROUND_BUTTON } from '../KidsUi'
import type { useKidsListening } from './useKidsListening'

/** Over the picture: Strobi offers to tell the story, then a round button to stop and go on. */
const ListenButton = ({
  status,
  locked,
  page,
  play,
  pause,
  shown,
  style,
}: Pick<ReturnType<typeof useKidsListening>, 'status' | 'locked' | 'play' | 'pause'> & {
  /** The page the reader is on. */
  page: number
  shown: boolean
  style: ViewStyle
}) => {
  const { t } = useTranslation()
  const router = useRouter()
  const idle = status === 'idle' || status === 'ended' || status === 'failed'
  const label = t(
    status === 'failed'
      ? 'kids.listen.failed'
      : idle
        ? 'kids.listen'
        : status === 'paused'
          ? 'kids.listen.resume'
          : 'kids.listen.pause'
  )
  const press = () => {
    if (locked) router.push({ pathname: '/premium', params: { from: 'kids', door: 'kids_listen' } })
    else if (idle || status === 'paused') play(page)
    else pause()
  }
  return (
    <AnimatedBox
      pointerEvents={shown ? 'auto' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      style={[
        { position: 'absolute' },
        // As the bar at the top comes and goes.
        { opacity: shown ? 1 : 0, transitionProperty: 'opacity', transitionDuration: 200 },
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={locked ? t('kids.listen.premium') : label}
        hitSlop={6}
        onPress={press}
        style={({ pressed }) => [
          {
            height: ROUND_BUTTON,
            minWidth: ROUND_BUTTON,
            borderRadius: ROUND_BUTTON / 2,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: KIDS.paper,
            boxShadow: cardShadow,
            transform: [{ scale: pressed ? 0.95 : 1 }],
          },
          idle && { gap: 5, paddingRight: locked ? 12 : 17 },
        ]}
      >
        {idle ? (
          <>
            {/* He looks up at the picture he is about to tell, from its lower left: curious, he
                looks further to the right than at rest. His drawing has air around him, which
                stands for the padding. */}
            <StrobiAvatar animation="curious" size={42} face="neutral" lookAt={[1, 0.7]} still />
            <KidsText face="title" size={16}>
              {label}
            </KidsText>
            {locked && <PremiumStar size={18} />}
          </>
        ) : status === 'loading' ? (
          <ActivityIndicator color={KIDS.orange} />
        ) : (
          <KidsIcon
            name={status === 'paused' ? 'play' : 'pause'}
            size={22}
            color={KIDS.orange}
            weight={3}
          />
        )}
      </Pressable>
    </AnimatedBox>
  )
}

export default ListenButton
