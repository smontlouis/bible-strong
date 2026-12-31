import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Animated, { FadeIn } from 'react-native-reanimated'
import PassageChip from '~common/PassageChip'
import { TouchableBox } from '~common/ui/Box'
import PageContent from '~common/ui/PageContent'
import Text from '~common/ui/Text'
import { ChainIcon } from './HeaderTabActions'
import { useWindowHeader } from './WindowHeader'
import type { useReadPassage } from './useReadPassage'

type ReadPassage = ReturnType<typeof useReadPassage>

/**
 * A list kept to the passage read beside it, which is named above it with the way out of it. Its
 * chain cut, it shows everything.
 */
export default function ReadPassageList({
  passage,
  showAllLabel,
  onPlainGround,
  children,
}: {
  passage: ReadPassage
  showAllLabel: string
  onPlainGround?: boolean
  children: ReactNode
}) {
  const { t } = useTranslation()
  const isWindow = useWindowHeader()
  return (
    <>
      {passage?.isFollowed && (
        <PageContent className="px-[20px] pt-[12px] pb-[4px]">
          <PassageChip
            label={passage.label}
            clearLabel={
              passage.isSelection ? t('commentaries.resource.exitVerseFilter') : showAllLabel
            }
            onClear={passage.leave}
            onPlainGround={onPlainGround}
          />
        </PageContent>
      )}
      {/* Windows have the chain in their header. */}
      {passage && !passage.isFollowed && !isWindow && (
        <PageContent className="px-[20px] pt-[12px] pb-[4px] flex-row">
          <TouchableBox
            className="flex-row items-center gap-[7px] h-[32px] px-[12px] rounded-full border-border border-[1px]"
            activeOpacity={0.62}
            accessibilityRole="button"
            accessibilityLabel={`${t('tabs.follow')} · ${passage.label}`}
            onPress={passage.toggle}
          >
            <ChainIcon chain="off" size={14} />
            <Text className="text-[14px] text-grey" numberOfLines={1}>
              {passage.label}
            </Text>
          </TouchableBox>
        </PageContent>
      )}
      {/* Another passage is another list, from its top. */}
      <Animated.View
        key={passage?.isFollowed ? passage.label : ''}
        entering={FadeIn.duration(150)}
        style={{ flex: 1, minHeight: 0 }}
      >
        {children}
      </Animated.View>
    </>
  )
}

/** Under « nothing on this passage »: everything, in one press. */
export function ShowAllButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableBox
      className="h-[36px] px-[16px] rounded-full bg-light-primary items-center justify-center"
      activeOpacity={0.62}
      accessibilityRole="button"
      onPress={onPress}
    >
      <Text className="text-link text-[13px] font-semibold">{label}</Text>
    </TouchableBox>
  )
}
