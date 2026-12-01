import SplitColumns from '~common/ui/SplitColumns'
import { SPLIT_SIDE_WIDTH, splitPageWidth } from '~common/ui/widePage'
import type { WidePage } from '~common/ui/useWidePage'
import { pageContentStyle } from '~common/ui/PageContent'
import React from 'react'
import { ScrollView } from 'react-native'
import { useTranslation } from 'react-i18next'
import Empty from '~common/Empty'
import Loading from '~common/Loading'
import { usePageBottomInset } from '~common/ui/Box'
import type {
  StrongLexiconEntity,
  StrongLexiconEntityRelation,
} from '~features/resources/strongLexiconAccess'
import Card from '~common/ui/Card'
import { StrongEntityRelationList, StrongEntitySummaryCard } from './StrongDetailUI'
import { STUDY_COLUMN_MAX_WIDTH, StudyCardBody, StudySection } from '~common/ui/StudySection'
import { StrongEntityRelationGraph } from './StrongEntityRelationGraph'
import EntityChronologySection from '~features/studyLinks/EntityChronologySection'
import StudyLinksSections from '~features/studyLinks/StudyLinksSections'
import StrongEntityPortraitHeader from './StrongEntityPortraitHeader'
import AskStrobiPill from '~features/study-assistant/AskStrobiPill'
import { entityContext } from '~features/study-assistant/referenceContext'
import StrongEntityPlaceMap from './biblicalMap/StrongEntityPlaceMap'
import { useEntityPortraitCatalog } from './entityPortraitManifest'
import { splitStrongEntityRelations } from './strongEntityPresentation'
import type { StrongReadingTypography } from './strongEditorialHtmlStyles'
type Props = {
  /** The page as its screen measured it: wide, the portrait stays beside what follows it. */
  page?: WidePage
  language?: 'fr' | 'en'
  entity?: StrongLexiconEntity
  loading: boolean
  readingTypography: StrongReadingTypography
  onOpenBibleReference: (osis: string) => void
  onOpenStrong: (stepCode: string) => void
  onOpenEntityProfile: (entityKey: string) => void
  onOpenEntityRelation: (relation: StrongLexiconEntityRelation) => void
  /** The map of the places of the Bible, opened on this place. */
  onOpenMap?: (focus: string) => void
  /** A card the chapter offered and the reader has not collected (ADR-0090). */
  newCard?: string
  /** A card opened from the album: the page shows its life stage (ADR-0090). */
  card?: string
}

const StrongEntityPage = ({
  page,
  language,
  entity,
  loading,
  readingTypography,
  onOpenBibleReference,
  onOpenStrong,
  onOpenEntityProfile,
  onOpenEntityRelation,
  onOpenMap,
  newCard,
  card,
}: Props) => {
  const { t, i18n } = useTranslation()
  const bottomInset = usePageBottomInset()
  const catalog = useEntityPortraitCatalog()
  if (loading) return <Loading message={t('Chargement...')} />
  if (!entity) {
    return <Empty message={t('strongDetail.entity.unavailable')} />
  }

  const { graph, remaining } = splitStrongEntityRelations(entity)
  const place = entity.place
  // A painted entity opens on its portrait (ADR-0089); the others keep the compact card.
  const portrait = catalog?.entities[entity.uniqueName]
  const studyLanguage = language ?? (i18n.language === 'fr' ? 'fr' : 'en')
  const strobi = (
    <AskStrobiPill
      className={portrait ? 'mt-[14px]' : 'mb-[14px]'}
      context={entityContext(entity, studyLanguage)}
      subject={entity.name}
    />
  )

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        pageContentStyle,
        {
          maxWidth: page?.wide
            ? splitPageWidth(STUDY_COLUMN_MAX_WIDTH)
            : STUDY_COLUMN_MAX_WIDTH + 40,
          paddingHorizontal: 20,
          paddingTop: 22,
          paddingBottom: 90 + bottomInset,
        },
      ]}
    >
      {page?.wide ? (
        <SplitColumns
          height={page.height}
          top={22}
          startWidth={SPLIT_SIDE_WIDTH}
          endMaxWidth={STUDY_COLUMN_MAX_WIDTH}
          start={
            <>
              {catalog && portrait && (
                <StrongEntityPortraitHeader
                  entity={entity}
                  entry={portrait}
                  catalog={catalog}
                  language={language ?? i18n.language}
                  newCard={newCard}
                  card={card}
                  onOpenStrong={onOpenStrong}
                />
              )}
              {strobi}
              {portrait ? (
                <StudySection title={t('strongDetail.entity.presentation')}>
                  <StrongEntitySummaryCard
                    entity={entity}
                    expanded
                    hidesHeader
                    readingTypography={readingTypography}
                    onOpenBibleReference={onOpenBibleReference}
                    onOpenStrong={onOpenStrong}
                  />
                </StudySection>
              ) : (
                <Card>
                  <StudyCardBody>
                    <StrongEntitySummaryCard
                      entity={entity}
                      expanded
                      readingTypography={readingTypography}
                      onOpenBibleReference={onOpenBibleReference}
                      onOpenStrong={onOpenStrong}
                    />
                  </StudyCardBody>
                </Card>
              )}
            </>
          }
          end={
            <>
              <EntityChronologySection subjectKey={entity.uniqueName} language={studyLanguage} />

              {entity.category === 'place' && !!place && onOpenMap && (
                <StrongEntityPlaceMap entity={entity} onOpenMap={onOpenMap} />
              )}

              {graph.length > 0 && (
                <StudySection title={t('strongDetail.entity.relationships')} surface="none">
                  <StrongEntityRelationGraph
                    languageOverride={language}
                    entity={entity}
                    currentProfileEntityKey={entity.uniqueName}
                    onOpenProfile={onOpenEntityProfile}
                    onOpenEntity={onOpenEntityRelation}
                  />
                </StudySection>
              )}

              {remaining.length > 0 && (
                <StudySection
                  title={
                    graph.length > 0
                      ? t('strongDetail.entity.allRelationships')
                      : t('strongDetail.entity.relationships')
                  }
                  surface="none"
                >
                  <StrongEntityRelationList
                    relations={remaining}
                    onOpenEntity={onOpenEntityRelation}
                  />
                </StudySection>
              )}

              <StudyLinksSections
                kind="entity"
                subjectKey={entity.uniqueName}
                language={studyLanguage}
                without="timeline"
              />
            </>
          }
        />
      ) : (
        <>
          {catalog && portrait && (
            <StrongEntityPortraitHeader
              entity={entity}
              entry={portrait}
              catalog={catalog}
              language={language ?? i18n.language}
              newCard={newCard}
              card={card}
              onOpenStrong={onOpenStrong}
            />
          )}
          {strobi}
          {portrait ? (
            <StudySection title={t('strongDetail.entity.presentation')}>
              <StrongEntitySummaryCard
                entity={entity}
                expanded
                hidesHeader
                readingTypography={readingTypography}
                onOpenBibleReference={onOpenBibleReference}
                onOpenStrong={onOpenStrong}
              />
            </StudySection>
          ) : (
            <Card>
              <StudyCardBody>
                <StrongEntitySummaryCard
                  entity={entity}
                  expanded
                  readingTypography={readingTypography}
                  onOpenBibleReference={onOpenBibleReference}
                  onOpenStrong={onOpenStrong}
                />
              </StudyCardBody>
            </Card>
          )}

          <EntityChronologySection subjectKey={entity.uniqueName} language={studyLanguage} />

          {entity.category === 'place' && !!place && onOpenMap && (
            <StrongEntityPlaceMap entity={entity} onOpenMap={onOpenMap} />
          )}

          {graph.length > 0 && (
            <StudySection title={t('strongDetail.entity.relationships')} surface="none">
              <StrongEntityRelationGraph
                languageOverride={language}
                entity={entity}
                currentProfileEntityKey={entity.uniqueName}
                onOpenProfile={onOpenEntityProfile}
                onOpenEntity={onOpenEntityRelation}
              />
            </StudySection>
          )}

          {remaining.length > 0 && (
            <StudySection
              title={
                graph.length > 0
                  ? t('strongDetail.entity.allRelationships')
                  : t('strongDetail.entity.relationships')
              }
              surface="none"
            >
              <StrongEntityRelationList relations={remaining} onOpenEntity={onOpenEntityRelation} />
            </StudySection>
          )}

          <StudyLinksSections
            kind="entity"
            subjectKey={entity.uniqueName}
            language={studyLanguage}
            without="timeline"
          />
        </>
      )}
    </ScrollView>
  )
}

export default StrongEntityPage
