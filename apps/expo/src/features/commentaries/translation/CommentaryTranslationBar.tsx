import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Platform, Pressable } from 'react-native'
import { useTranslation } from 'react-i18next'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import { HStack } from '~common/ui/Box'
import Text from '~common/ui/Text'
import PremiumStar from '~features/premium/PremiumStar'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'
import type { CommentaryTranslation } from './useCommentaryTranslation'
import { EASE_OUT, useSwap } from './useSwap'

/** To the upper right: interested in what it is asked, rather than merely pleased. */
const LOOKS_UP: readonly [number, number] = [1, 0.7]

/**
 * Strobi offers to translate the section, with the star of Premium where Premium opens it, as it
 * does for the stories. The same bar then says that it translates, that the text is a translation,
 * and leads back to the original.
 */
export default function CommentaryTranslationBar({
  translation,
  className,
}: {
  translation: CommentaryTranslation
  className?: string
}) {
  const { t } = useTranslation()
  const still = useReducedMotion()
  const [pressed, setPressed] = useState(false)
  const { state, progress, trouble, translate, showOriginal } = translation
  const { shown, style } = useSwap(state)
  const offers = state === 'locked' || state === 'original'

  const said = {
    locked: t('commentaries.translation.translate'),
    original: t('commentaries.translation.translate'),
    translating:
      progress === undefined
        ? t('commentaries.translation.translating')
        : t('commentaries.translation.translatingLong', { percent: Math.round(progress * 100) }),
    translated: t('commentaries.translation.translated'),
    failed: t(`commentaries.translation.trouble.${trouble ?? 'other'}`),
  }[shown]
  const action = {
    locked: undefined,
    original: undefined,
    translating: { label: t('commentaries.translation.stop'), run: showOriginal },
    translated: { label: t('commentaries.translation.showOriginal'), run: showOriginal },
    failed: { label: t('commentaries.translation.retry'), run: translate },
  }[shown]

  // Android and the web read the line by themselves as it changes.
  const before = useRef(state)
  useEffect(() => {
    if (Platform.OS === 'ios' && before.current === 'translating' && state !== 'translating')
      AccessibilityInfo.announceForAccessibility(said)
    before.current = state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  return (
    <Animated.View
      style={{
        transform: [{ scale: pressed && !still ? 0.98 : 1 }],
        opacity: pressed && still ? 0.7 : 1,
        transitionProperty: ['transform', 'opacity'],
        transitionDuration: 130,
        transitionTimingFunction: EASE_OUT,
      }}
    >
      <HStack
        className={`min-h-[44px] items-center rounded-full bg-canvas pl-[8px] pr-[6px] ${className ?? ''}`}
      >
        <Pressable
          className="min-h-[44px] flex-1 flex-row items-center gap-[10px]"
          disabled={!offers}
          onPress={translate}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          accessibilityRole={offers ? 'button' : undefined}
          accessibilityLabel={
            state === 'locked' ? t('commentaries.translation.translateWithPremium') : undefined
          }
        >
          <StrobiAvatar
            animation={state === 'translating' ? 'writing' : 'curious'}
            size={30}
            face={state === 'failed' ? 'confused' : state === 'translated' ? 'happy' : 'neutral'}
            lookAt={offers ? LOOKS_UP : null}
            still={state !== 'translating'}
          />
          <Animated.View
            accessibilityLiveRegion="polite"
            style={[
              { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
              // In the middle of the whole bar: as much room after it as Strobi takes before.
              (shown === 'locked' || shown === 'original') && {
                justifyContent: 'center',
                paddingRight: 42,
              },
              style,
            ]}
          >
            <Text
              className={
                shown === 'locked' || shown === 'original'
                  ? 'shrink text-[15px] font-semibold'
                  : 'shrink text-[14px] leading-[19px] text-grey'
              }
            >
              {said}
            </Text>
            {shown === 'locked' && <PremiumStar size={18} />}
          </Animated.View>
        </Pressable>
        {action && (
          <Animated.View style={style}>
            <Pressable
              className="min-h-[44px] justify-center px-[10px]"
              onPress={action.run}
              accessibilityRole="button"
            >
              <Text className="text-[14px] font-semibold text-link">{action.label}</Text>
            </Pressable>
          </Animated.View>
        )}
      </HStack>
    </Animated.View>
  )
}
