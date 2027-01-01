import type { TFunction } from 'i18next'
import { TouchableBox, VStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import StudyItem from '~features/studies/drag/StudyItem'
import type { StudyItemContent } from '~features/studies/studyQuotes'

/** The verses a section covers, as the reader names them: « Verset 3 », « Versets 1–5 ». */
export const formatCommentarySectionRange = (
  t: TFunction,
  start: number,
  end: number,
  introductionLabel?: string
) => {
  if (introductionLabel && start === 0 && end === 0) return introductionLabel
  return start === end
    ? t('commentaries.resource.verse', { range: `${start}` })
    : t('commentaries.resource.verses', { range: `${start}–${end}` })
}

/**
 * A section of a commentary's chapter, as a row of its card: the verses it covers, then its first
 * lines. Among those of several commentaries, `source` says whose it is.
 */
const CommentarySectionRow = ({
  rangeLabel,
  preview,
  onPress,
  source,
  avatar,
  studyItem,
}: {
  rangeLabel: string
  preview: string
  onPress: () => void
  source?: string
  avatar?: React.ReactNode
  /** The section as a Study beside it takes it. */
  studyItem?: StudyItemContent
}) => (
  <StudyItem item={studyItem}>
    <TouchableBox
      className="overflow-hidden border-continuous flex-row items-center gap-[12px] px-[16px] py-[12px]"
      activeOpacity={0.62}
      onPress={onPress}
      accessibilityRole="button"
    >
      {avatar}
      <VStack className="flex-[1] gap-[2px]">
        <Text className="text-[15px] font-semibold" numberOfLines={1}>
          {rangeLabel}
          {source ? <Text className="text-grey text-[13px]">{`\u00a0\u00a0${source}`}</Text> : null}
        </Text>
        <Text className="text-grey text-[14px] leading-[20px]" numberOfLines={2}>
          {preview}
        </Text>
      </VStack>
      <FeatherIcon name="chevron-right" size={18} color="grey" />
    </TouchableBox>
  </StudyItem>
)

export default CommentarySectionRow
