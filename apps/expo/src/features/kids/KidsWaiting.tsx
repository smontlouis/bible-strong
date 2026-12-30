// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, ScrollView, useWindowDimensions, View } from 'react-native'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { useConnectionStatus } from '~helpers/useConnection'
import AtlasLoop from './AtlasLoop'
import KidsBar from './KidsBar'
import { useLanguageButton } from './KidsSheet'
import { BANNER, DOVE, DOVE_ATLAS } from './kidsBundled'
import { cardShadow, KIDS } from './kidsTheme'
import { BigButton, KidsText } from './KidsUi'
import { useKidsClock } from './useKidsClock'

const RETRY_EVERY = 12_000

type WaitingProps = { failed: boolean; onRetry: () => void }

/**
 * Nothing could be read and nothing is kept yet: a picture that comes with the app, what is
 * missing in plain words, and the page goes on by itself once the network is back.
 */
const Unreachable = ({ onRetry }: Pick<WaitingProps, 'onRetry'>) => {
  const { t } = useTranslation()
  const { width, height } = useWindowDimensions()
  const connection = useConnectionStatus()
  const clock = useKidsClock()
  const offline = connection === 'offline'
  const wasOffline = useRef(false)
  useEffect(() => {
    if (offline) wasOffline.current = true
    else if (connection === 'internet' && wasOffline.current) {
      wasOffline.current = false
      onRetry()
    }
  }, [connection, offline, onRetry])
  // Some networks come back without saying so.
  useEffect(() => {
    const timer = setInterval(onRetry, RETRY_EVERY)
    return () => clearInterval(timer)
  }, [onRetry])
  const beside = width > height
  const picture = beside ? Math.min(width * 0.42, height * 0.9) : Math.min(width - 48, 440)
  return (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        flexDirection: beside ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: beside ? 34 : 26,
        paddingHorizontal: 24,
        paddingVertical: beside ? 24 : 90,
      }}
    >
      <View
        style={{
          width: picture,
          aspectRatio: 1.35,
          borderRadius: 34,
          borderCurve: 'continuous',
          borderWidth: 5,
          borderColor: KIDS.white,
          boxShadow: cardShadow,
          overflow: 'hidden',
        }}
      >
        <Image
          source={BANNER}
          contentFit="cover"
          accessible={false}
          style={{ position: 'absolute', inset: 0 }}
        />
        <View style={{ position: 'absolute', left: '38%', top: '8%' }}>
          <AtlasLoop
            name="colombe"
            source={DOVE}
            atlas={DOVE_ATLAS}
            width={picture * 0.24}
            height={picture * 0.24}
            clock={clock}
          />
        </View>
      </View>
      <View style={{ maxWidth: 420, flexShrink: 1, alignItems: 'center', gap: 12 }}>
        <KidsText accessibilityRole="header" face="heavy" size={27} className="text-center">
          {t(offline ? 'kids.offline.title' : 'kids.unreachable.title')}
        </KidsText>
        <KidsText size={18} color={KIDS.soft} className="text-center mb-[8px]">
          {t(offline ? 'kids.offline.message' : 'kids.unreachable')}
        </KidsText>
        <BigButton label={t('kids.retry')} onPress={onRetry} />
      </View>
    </ScrollView>
  )
}

/** While the stories come, or when they cannot be reached. */
export const Waiting = ({ failed, onRetry }: WaitingProps) => (
  <View style={{ flex: 1, justifyContent: 'center', backgroundColor: KIDS.paper }}>
    {failed ? <Unreachable onRetry={onRetry} /> : <ActivityIndicator color={KIDS.orange} />}
  </View>
)

/** Over a page whose words are on their way in another language. */
export const ChangingLanguage = ({ paper = KIDS.paper }: { paper?: string }) => (
  <View
    pointerEvents="none"
    className="absolute inset-0 items-center justify-center"
    style={{ backgroundColor: `${paper}99` }}
  >
    <ActivityIndicator size="large" color={KIDS.orange} />
  </View>
)

/** The same for a whole page, with its way out, or back to a language that is here. */
const KidsWaiting = (props: WaitingProps) => {
  const { t } = useTranslation()
  const router = useRouter()
  const language = useLanguageButton()
  return (
    <KidsBar
      left={{ icon: 'back', label: t('kids.back'), onPress: () => goBackOrHome(router) }}
      right={language}
    >
      <Waiting {...props} />
    </KidsBar>
  )
}

export default KidsWaiting
