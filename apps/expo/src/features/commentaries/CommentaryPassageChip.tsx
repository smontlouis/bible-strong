import { useTranslation } from 'react-i18next'
import { useSetAtom } from 'jotai/react'
import Box, { TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { showCommentaryChapterAtom } from '~state/tabs'

/** The verses a commentary Tab keeps to, with the way back to the whole chapter. */
export default function CommentaryPassageChip({
  tabId,
  label,
  onClear,
  onPrevious,
  onNext,
}: {
  tabId: string
  label: string
  onClear?: () => void
  /** The verse before, the verse after: absent at the ends of the chapter. */
  onPrevious?: () => void
  onNext?: () => void
}) {
  const { t } = useTranslation()
  const showChapter = useSetAtom(showCommentaryChapterAtom)
  return (
    <Box className="flex-row items-center gap-[7px]">
      <Box
        className={`flex-row items-center bg-surface rounded-full h-[32px] ${onPrevious || onNext ? 'px-[2px]' : 'px-[12px]'}`}
      >
        {(onPrevious || onNext) && (
          <StepButton icon="chevron-left" label={t('Verset précédent')} onPress={onPrevious} />
        )}
        <Text className="font-bold text-[14px]" numberOfLines={1}>
          {label}
        </Text>
        {(onPrevious || onNext) && (
          <StepButton icon="chevron-right" label={t('Verset suivant')} onPress={onNext} />
        )}
      </Box>
      <TouchableBox
        className="rounded-full bg-surface items-center justify-center w-[28px] h-[28px]"
        activeOpacity={0.62}
        onPress={onClear ?? (() => showChapter(tabId))}
        accessibilityRole="button"
        accessibilityLabel={t('commentaries.resource.exitVerseFilter')}
      >
        <FeatherIcon name="x" size={14} />
      </TouchableBox>
    </Box>
  )
}

function StepButton({
  icon,
  label,
  onPress,
}: {
  icon: 'chevron-left' | 'chevron-right'
  label: string
  onPress?: () => void
}) {
  return (
    <TouchableBox
      className="rounded-full items-center justify-center w-[28px] h-[28px] hover:bg-light-grey"
      style={{ opacity: onPress ? 1 : 0.3 }}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <FeatherIcon name={icon} size={15} color="grey" />
    </TouchableBox>
  )
}
