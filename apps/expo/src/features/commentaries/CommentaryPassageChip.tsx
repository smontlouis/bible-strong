import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { useSetAtom } from 'jotai/react'
import PassageChip from '~common/PassageChip'
import { showCommentaryChapterAtom } from '~state/tabs'

/** The verses a commentary Tab keeps to, with the way back to the whole chapter. */
export default function CommentaryPassageChip({
  tabId,
  onClear,
  ...props
}: Omit<ComponentProps<typeof PassageChip>, 'clearLabel' | 'onClear'> & {
  tabId: string
  onClear?: () => void
}) {
  const { t } = useTranslation()
  const showChapter = useSetAtom(showCommentaryChapterAtom)
  return (
    <PassageChip
      {...props}
      clearLabel={t('commentaries.resource.exitVerseFilter')}
      onClear={onClear ?? (() => showChapter(tabId))}
    />
  )
}
