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
}: {
  tabId: string
  label: string
  onClear?: () => void
}) {
  const { t } = useTranslation()
  const showChapter = useSetAtom(showCommentaryChapterAtom)
  return (
    <Box className="flex-row items-center gap-[7px]">
      <Box className="bg-surface rounded-full h-[32px] px-[12px] justify-center">
        <Text className="font-bold text-[14px]" numberOfLines={1}>
          {label}
        </Text>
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
