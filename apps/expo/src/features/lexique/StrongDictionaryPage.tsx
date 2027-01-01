import { pageContentStyle } from '~common/ui/PageContent'
import React from 'react'
import { ScrollView } from 'react-native'
import { useTranslation } from 'react-i18next'
import Empty from '~common/Empty'
import { usePageBottomInset } from '~common/ui/Box'
import { usePageEndRoom } from '~features/app-switcher/usePageEndRoom'
import type { StrongLexiconEntry } from '~features/resources/strongLexiconAccess'
import StudyQuotable from '~features/studies/drag/StudyQuotable'
import { getStrongQuoteSource } from './strongStudyPayload'
import { StrongEditorialHtml } from './StrongDetailUI'
import { STUDY_COLUMN_MAX_WIDTH, StudySection } from '~common/ui/StudySection'
type Props = {
  entry: StrongLexiconEntry
  onOpenBibleReference: (osis: string) => void
  onOpenStrong: (stepCode: string) => void
}

const StrongDictionaryPage = ({ entry, onOpenBibleReference, onOpenStrong }: Props) => {
  const { t } = useTranslation()
  const bottomInset = usePageBottomInset()
  const endRoom = usePageEndRoom(90)
  const resource = entry.resources[0]
  if (!resource) {
    return <Empty message={t('strongDetail.dictionary.unavailable')} />
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        pageContentStyle,
        {
          maxWidth: STUDY_COLUMN_MAX_WIDTH + 40,
          paddingHorizontal: 20,
          paddingTop: 22,
          paddingBottom: endRoom + bottomInset,
        },
      ]}
    >
      <StudySection title={resource.source} className="mt-[0px]">
        <StudyQuotable source={getStrongQuoteSource(entry)}>
          <StrongEditorialHtml
            selectable
            value={resource.contentHtml}
            onOpenBibleReference={onOpenBibleReference}
            onOpenStrong={onOpenStrong}
          />
        </StudyQuotable>
      </StudySection>
    </ScrollView>
  )
}

export default StrongDictionaryPage
