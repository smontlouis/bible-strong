// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Pressable, type ViewStyle, View } from 'react-native'

import StrobiAvatar from '~features/study-assistant/StrobiAvatar'

import { cardShadow, KIDS } from '../kidsTheme'
import { KidsIcon, KidsText, PremiumStar } from '../KidsUi'
import type { useKidsListening } from './useKidsListening'

export const LISTEN_BUTTON = 52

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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={locked ? t('kids.listen.premium') : label}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      pointerEvents={shown ? 'auto' : 'none'}
      onPress={press}
      style={({ pressed }) => [
        {
          position: 'absolute',
          height: LISTEN_BUTTON,
          minWidth: LISTEN_BUTTON,
          borderRadius: LISTEN_BUTTON / 2,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: KIDS.paper,
          boxShadow: cardShadow,
          opacity: shown ? 1 : 0,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        },
        idle && { paddingLeft: 8, paddingRight: locked ? 16 : 20 },
        style,
      ]}
    >
      {idle ? (
        <>
          {/* He looks up at the picture he is about to tell, from its lower left. */}
          <View style={{ margin: -4 }}>
            {/* Curious, he looks further to the right than at rest, and draws back: larger, he
                fills the button the same. */}
            <StrobiAvatar animation="curious" size={46} face="neutral" lookAt={[1, 0.7]} still />
          </View>
          <KidsText face="title" size={18}>
            {label}
          </KidsText>
          {locked && <PremiumStar />}
        </>
      ) : status === 'loading' ? (
        <ActivityIndicator color={KIDS.orange} />
      ) : (
        <KidsIcon
          name={status === 'paused' ? 'play' : 'pause'}
          size={26}
          color={KIDS.orange}
          weight={3}
        />
      )}
    </Pressable>
  )
}

export default ListenButton
