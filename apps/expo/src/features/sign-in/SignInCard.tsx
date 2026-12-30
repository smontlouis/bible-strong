import { useTranslation } from 'react-i18next'
import Box, { HStack } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { twMerge } from '~common/ui/classNames'
import { floatingShadow } from '~common/ui/surfaces'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'
import useLogin from '~helpers/useLogin'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { PillButton } from './SignInControls'
import { HighlightedVerse, SceneTile } from './SignInScene'
import { useSignInPalette } from './signInPalette'

const STRIP_HEIGHT = 148
const CENTER = { left: '50%', top: '50%' } as const

/** The home's invitation to sign in: the sign-in page's scene, in small. Gone once signed in. */
const SignInCard = ({ className }: { className?: string }) => {
  const { t } = useTranslation()
  const pushRouteOnce = usePushRouteOnce()
  const { isLogged } = useLogin()
  const { tint, card, ring, ringFaint } = useSignInPalette()

  if (isLogged) return null

  const cardLook = { backgroundColor: card, ...floatingShadow }
  const ringStyle = (size: number, color: string) => ({
    ...CENTER,
    width: size,
    height: size,
    marginLeft: -size / 2,
    marginTop: -size / 2,
    borderColor: color,
  })
  return (
    <Box
      className={twMerge(
        'bg-surface overflow-hidden rounded-[24px] border-continuous mx-[20px]',
        className
      )}
    >
      <Box
        className="overflow-hidden"
        style={{ height: STRIP_HEIGHT, backgroundColor: tint }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        <Box className="absolute rounded-full border-[1.5px]" style={ringStyle(236, ringFaint)} />
        <Box className="absolute rounded-full border-[1.5px]" style={ringStyle(146, ring)} />
        {/* Placed from the middle, so that they stay around Strobi on a wide home. */}
        <HStack
          className="absolute items-center gap-[8px] rounded-[12px] border-continuous py-[8px] pl-[8px] pr-[12px]"
          style={{
            ...CENTER,
            ...cardLook,
            marginLeft: -158,
            marginTop: -44,
            transform: [{ rotate: '-5deg' }],
          }}
        >
          <SceneTile item="notes" />
          <Text className="text-[13px] leading-[18px]">{t('signIn.scene.noteShort')}</Text>
        </HStack>
        <Box
          className="absolute w-[128px] rounded-[12px] border-continuous px-[10px] py-[8px]"
          style={{
            ...CENTER,
            ...cardLook,
            marginLeft: 42,
            marginTop: -64,
            transform: [{ rotate: '4deg' }],
          }}
        >
          <HighlightedVerse text={t('signIn.scene.verse')} size={12} />
        </Box>
        <HStack
          className="absolute items-center gap-[8px] rounded-[12px] border-continuous py-[8px] pl-[8px] pr-[12px]"
          style={{
            ...CENTER,
            ...cardLook,
            marginLeft: 40,
            marginTop: 28,
            transform: [{ rotate: '-3deg' }],
          }}
        >
          <SceneTile item="bookmarks" />
          <Text className="text-[13px] leading-[18px]">{t('signIn.scene.bookmark')}</Text>
        </HStack>
        <Box className="absolute" style={{ ...CENTER, marginLeft: -42, marginTop: -42 }}>
          <StrobiAvatar animation="happy" size={84} settleAfterMs={6000} pettable />
        </Box>
      </Box>
      <Box className="p-[18px]">
        <Text accessibilityRole="header" className="text-[20px] leading-[26px] font-semibold">
          {t('signIn.home.title')}
        </Text>
        <Text className="text-grey mt-[6px] mb-[16px] text-[15px] leading-[21px]">
          {t('signIn.card.message')}
        </Text>
        <PillButton
          tone="accent"
          height={48}
          role="link"
          label={t('Se connecter')}
          onPress={() => pushRouteOnce({ pathname: '/login' })}
        />
      </Box>
    </Box>
  )
}

export default SignInCard
