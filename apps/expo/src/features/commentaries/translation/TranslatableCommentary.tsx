import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Animated from 'react-native-reanimated'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import CommentaryTranslationBar from './CommentaryTranslationBar'
import type { CommentaryTranslation } from './useCommentaryTranslation'
import { useSwap } from './useSwap'

/** The text of a section, which fades when a translation takes its place. */
const SectionText = ({
  content,
  children,
}: {
  content: string
  children: (content: string) => ReactNode
}) => {
  const { shown, style } = useSwap(content)
  return <Animated.View style={style}>{children(shown)}</Animated.View>
}

/** A section of a commentary, under the bar that translates it where that is offered. */
export default function TranslatableCommentary({
  section,
  translation,
  children,
}: {
  section: { id: string; content: string }
  translation?: CommentaryTranslation
  children: (content: string) => ReactNode
}) {
  const { t } = useTranslation()
  return (
    <>
      {translation && <CommentaryTranslationBar translation={translation} className="mb-[14px]" />}
      {/* Another section takes its place at once: the reader asked for it. */}
      <SectionText key={section.id} content={translation?.content ?? section.content}>
        {children}
      </SectionText>
      {translation?.state === 'translated' && (
        <Box className="mt-[16px] gap-[4px]">
          <Text className="text-[12px] leading-[17px] text-tertiary">
            {t('commentaries.translation.note')}
          </Text>
          {translation.rights && (
            <Text className="text-[12px] leading-[17px] text-tertiary">
              {t('commentaries.translation.rights', { rights: translation.rights })}
            </Text>
          )}
        </Box>
      )}
    </>
  )
}
