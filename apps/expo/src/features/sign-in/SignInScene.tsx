import type { ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import Animated from 'react-native-reanimated'
import StrobiAvatar, {
  type StrobiAnimation,
  type StrobiHandle,
} from '~features/study-assistant/StrobiAvatar'
import { personalContentIcons } from '~common/personalContent'
import Box, { HStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'
import Text from '~common/ui/Text'
import { floatingShadow } from '~common/ui/surfaces'
import { resolveUniverseColors } from '~themes/universeColors'
import { useTheme } from '~themes/ThemeProvider'
import type { CardPlace, SignInLayout } from './signInLayout'
import { useSignInMotion } from './signInMotion'
import { useSignInPalette } from './signInPalette'

/** Strobi is drawn once at this size and scaled, so that it grows and shrinks smoothly. */
const STROBI_SIZE = 200
const CARD_BOX = { width: 240, height: 160 }

export const SceneTile = ({ item }: { item: 'notes' | 'study' | 'bookmarks' }) => {
  const theme = useTheme()
  const { foreground, background } = resolveUniverseColors(theme.colors, item)
  return (
    <IconTile size={26} bg={background}>
      <FeatherIcon name={personalContentIcons[item]} size={14} color={foreground} />
    </IconTile>
  )
}

/** A verse in the reading face, under the reader's highlighter. */
export const HighlightedVerse = ({ text, size = 15 }: { text: string; size?: number }) => {
  const { highlight } = useSignInPalette()
  return (
    <Text style={{ fontFamily: 'Literata Book', fontSize: size, lineHeight: size * 1.55 }}>
      <Text style={{ backgroundColor: highlight }}>{text}</Text>
    </Text>
  )
}

/** One of the cards around Strobi: it spreads out of it, then flies back into it. */
const FloatingCard = ({
  place,
  width,
  centerX,
  centerY,
  index,
  children,
}: {
  place: CardPlace
  width: number
  centerX: number
  centerY: number
  index: number
  children: ReactNode
}) => {
  const { move } = useSignInMotion()
  const { card } = useSignInPalette()
  return (
    <Animated.View
      className="absolute items-center justify-center"
      style={{
        ...CARD_BOX,
        left: -CARD_BOX.width / 2,
        top: -CARD_BOX.height / 2,
        opacity: place.opacity,
        transform: [
          { translateX: centerX + place.x },
          { translateY: centerY + place.y },
          { rotate: `${place.rotate}deg` },
          { scale: place.scale },
        ],
        ...move(['transform', 'opacity'], 520, index * 45),
      }}
    >
      <Box
        className="rounded-[16px] border-continuous p-[12px]"
        style={{ width, backgroundColor: card, ...floatingShadow }}
      >
        {children}
      </Box>
    </Animated.View>
  )
}

const CardHeading = ({ item, label }: { item: 'notes' | 'study'; label: string }) => (
  <HStack className="items-center gap-[8px]">
    <SceneTile item={item} />
    <Text className="text-grey shrink text-[13px] leading-[18px]" numberOfLines={1}>
      {label}
    </Text>
  </HStack>
)

/**
 * What an account keeps, around Strobi: a highlighted verse, a note, a study, a bookmark. It is
 * a picture for the eye; the page says the same in words, so it is left out of screen readers.
 */
export const SignInScene = ({
  layout,
  done,
  strobi,
}: {
  layout: SignInLayout
  done: boolean
  strobi: {
    animation: StrobiAnimation
    face?: string
    lookAt: readonly [number, number] | null
    settleAfterMs: number
    ref: Ref<StrobiHandle>
  }
}) => {
  const { t } = useTranslation()
  const { ring, ringFaint, tint } = useSignInPalette()
  const { move, reduced } = useSignInMotion()
  const { centerX, centerY, cards } = layout
  const center = (extra: { scale: number }[] = []) => [
    { translateX: centerX },
    { translateY: centerY },
    ...extra,
  ]
  const ringStyle = (size: number) => ({
    width: size,
    height: size,
    left: -size / 2,
    top: -size / 2,
    transform: center(),
    ...move(['width', 'height', 'left', 'top', 'transform'], 420),
  })
  const inner = Math.round(layout.strobi * 1.75)
  const outer = Math.round(layout.strobi * 2.7)
  return (
    <Box
      className="absolute inset-0"
      pointerEvents="box-none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Animated.View
        pointerEvents="none"
        className="absolute rounded-full border-[1.5px]"
        style={{ borderColor: ringFaint, ...ringStyle(outer) }}
      />
      <Animated.View
        pointerEvents="none"
        className="absolute rounded-full border-[1.5px]"
        style={{ borderColor: ring, ...ringStyle(inner) }}
      />
      {done && !reduced ? (
        <Animated.View
          pointerEvents="none"
          className="border-primary absolute rounded-full border-[3px]"
          style={{
            width: outer,
            height: outer,
            left: -outer / 2,
            top: -outer / 2,
            opacity: 0,
            transform: center([{ scale: 1.5 }]),
            animationName: {
              from: { opacity: 0.9, transform: center([{ scale: 0.5 }]) },
              to: { opacity: 0, transform: center([{ scale: 1.5 }]) },
            },
            animationDuration: 900,
            animationDelay: 380,
            animationTimingFunction: 'ease-out',
          }}
        />
      ) : null}
      <Box className="absolute inset-0" pointerEvents="none">
        <FloatingCard place={cards[0]} index={0} width={196} centerX={centerX} centerY={centerY}>
          <HighlightedVerse text={t('signIn.scene.verse')} />
          <Text className="text-grey mt-[6px] text-[13px] leading-[18px]">
            {t('signIn.scene.verseReference')}
          </Text>
        </FloatingCard>
        <FloatingCard place={cards[1]} index={1} width={146} centerX={centerX} centerY={centerY}>
          <CardHeading item="notes" label={t('signIn.scene.noteLabel')} />
          <Text className="mt-[8px] text-[13px] leading-[18px]">{t('signIn.scene.note')}</Text>
        </FloatingCard>
        <FloatingCard place={cards[2]} index={2} width={168} centerX={centerX} centerY={centerY}>
          <CardHeading item="study" label={t('signIn.scene.studyLabel')} />
          <Text className="mt-[8px] text-[13px] leading-[18px] font-semibold">
            {t('signIn.scene.study')}
          </Text>
        </FloatingCard>
        <FloatingCard place={cards[3]} index={3} width={136} centerX={centerX} centerY={centerY}>
          <HStack className="items-center gap-[8px]">
            <SceneTile item="bookmarks" />
            <Text className="shrink text-[13px] leading-[18px]">{t('signIn.scene.bookmark')}</Text>
          </HStack>
        </FloatingCard>
      </Box>
      <Animated.View
        className="absolute"
        style={{
          width: STROBI_SIZE,
          height: STROBI_SIZE,
          left: -STROBI_SIZE / 2,
          top: -STROBI_SIZE / 2,
          transform: center([{ scale: layout.strobi / STROBI_SIZE }]),
          ...move('transform', 420),
        }}
      >
        <StrobiAvatar
          animation={strobi.animation}
          size={STROBI_SIZE}
          face={strobi.face}
          lookAt={strobi.lookAt}
          settleAfterMs={strobi.settleAfterMs}
          avatarRef={strobi.ref}
          followPointer={!strobi.face}
          pettable
        />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        className="absolute h-[44px] w-[44px] items-center justify-center rounded-full border-[4px]"
        style={{
          // The check sits on Strobi's lower right edge.
          left: Math.round(layout.strobi * 0.28) - 22,
          top: Math.round(layout.strobi * 0.28) - 22,
          backgroundColor: '#1d8a4b',
          borderColor: tint,
          opacity: done ? 1 : 0,
          transform: center([{ scale: done ? 1 : 0.5 }]),
          ...move(['transform', 'opacity'], 400, done ? 450 : 0),
        }}
      >
        <FeatherIcon name="check" size={20} color="white" />
      </Animated.View>
    </Box>
  )
}
