import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getCommentaryByPublicationId } from '@bible-strong/resource-catalog/commentaries'
import ContextualSheet from '~common/ContextualPanel/ContextualSheet'
import { SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { MenuView } from '~common/ui/MenuView'
import Text from '~common/ui/Text'
import { getCommentaryBookLabel } from './commentaryBookLabel'
import CommentarySectionCard from './CommentarySectionCard'
import { getCommentaryShare } from './shareCommentary'
import { resourceShareMenuActions, runResourceShareAction } from '~features/share/resourceShare'
import { useResourceAccess } from '~features/resources/resourceAccess'
import type { ReadingSectionRequest } from '~features/resources/commentaryReadingAccess'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { resourceFailureFromAccessError } from '~features/resources/resourceFailure'
import { ResourceAccessError } from '~features/resources/resourceAccessError'
import type { InlineCommentarySection } from './inlineCommentaryPlacement'
import { useCommentaryTranslation } from './translation/useCommentaryTranslation'

export type InlineCommentaryRequest = ReadingSectionRequest & {
  excerpt: string
  sections?: readonly InlineCommentarySection[]
}
export default function InlineCommentaryReader({
  request,
  onClose,
  embedded = false,
  onSelectSection,
}: {
  request?: InlineCommentaryRequest
  onClose: () => void
  embedded?: boolean
  onSelectSection?: (sectionId: string) => void
}) {
  const sheet = useRef<SheetRef>(null)
  const resources = useResourceAccess()
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const [selection, setSelection] = useState<{ group: string; id: string }>()
  const options = request?.sections ?? []
  const group = request
    ? [
        request.resourceId,
        request.language,
        request.revision,
        request.book,
        request.chapter,
        request.sectionId,
      ].join(':')
    : ''
  const selectedId = selection?.group === group ? selection.id : request?.sectionId
  const option = options.find(item => item.sectionId === selectedId)
  const selectedRequest = request ? { ...request, ...option } : undefined
  const sectionIndex = options.findIndex(item => item.sectionId === selectedId)
  const select = (id: string) => {
    setSelection({ group, id })
    onSelectSection?.(id)
  }
  const close = () => {
    setSelection(undefined)
    onClose()
  }
  useEffect(() => {
    if (request && !embedded) sheet.current?.present()
  }, [request, embedded])
  const query = useQuery({
    queryKey: [
      'inline-commentary-section',
      request?.resourceId,
      request?.language,
      request?.revision,
      request?.book,
      request?.chapter,
      selectedRequest?.sectionId,
    ],
    queryFn: () => resources.commentaryReading.loadSection(selectedRequest!),
    enabled: !!selectedRequest,
    staleTime: Infinity,
    retry: false,
    networkMode: 'always',
  })
  const entry = request
    ? getCommentaryByPublicationId(request.resourceId, request.language)
    : undefined
  const translation = useCommentaryTranslation({
    entry,
    language: request?.language ?? 'en',
    book: request?.book ?? 0,
    chapter: request?.chapter ?? 0,
    section: query.data?.section,
  })
  const editionUnavailable =
    query.error instanceof ResourceAccessError && query.error.code === 'NOT_FOUND'
  const share =
    query.data && entry && request
      ? getCommentaryShare({
          entry,
          passage: `${getCommentaryBookLabel(request.book)} ${request.chapter}:${
            query.data.section.rangeStartVerse
          }${
            query.data.section.rangeEndVerse !== query.data.section.rangeStartVerse
              ? `–${query.data.section.rangeEndVerse}`
              : ''
          }`,
          sections: [translation ?? query.data.section],
          location: { language: request.language, book: request.book, chapter: request.chapter },
        })
      : undefined
  const content = (
    <>
      {query.data && entry && request ? (
        <CommentarySectionCard
          preview
          entry={entry}
          language={request.language}
          book={request.book}
          chapter={request.chapter}
          section={query.data.section}
          translation={translation}
          onPrevious={
            sectionIndex > 0 ? () => select(options[sectionIndex - 1].sectionId) : undefined
          }
          onNext={
            sectionIndex >= 0 && sectionIndex < options.length - 1
              ? () => select(options[sectionIndex + 1].sectionId)
              : undefined
          }
        />
      ) : (
        <Box className="gap-[16px]">
          <Text className="text-[16px] leading-[24px]">{selectedRequest?.excerpt}</Text>
          {editionUnavailable ? (
            <Box className="gap-[12px]">
              <Text className="text-tertiary">{t('inlineCommentary.editionUnavailable')}</Text>
              <Text
                className="text-link font-semibold"
                onPress={() => {
                  if (!request) return
                  // The section's chapter may not be the reader's (KJV Mal 4 read in LSG Mal 3).
                  void queryClient.invalidateQueries({
                    queryKey: ['inline-commentary-index', request.book],
                  })
                  if (embedded) onClose()
                  else sheet.current?.dismiss()
                }}
              >
                {t('inlineCommentary.refresh')}
              </Text>
            </Box>
          ) : query.isError ? (
            <ResourceUnavailableView
              title={t('inlineCommentary.unavailable')}
              size="small"
              failure={resourceFailureFromAccessError(query.error)}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <Text className="text-grey">{t('Chargement...')}</Text>
          )}
        </Box>
      )}
    </>
  )
  if (embedded)
    return (
      <Box key={selectedId} className="p-[16px]">
        {content}
      </Box>
    )
  return (
    <ContextualSheet
      ref={sheet}
      panelWidth={500}
      snapPoints={[0.85]}
      onDismiss={close}
      onClose={close}
      header={
        <SheetHeader
          title={entry?.shortName || t('Commentaires')}
          rightComponent={
            share ? (
              <MenuView
                actions={resourceShareMenuActions(t, share)}
                onPressAction={({ nativeEvent }) => {
                  runResourceShareAction(nativeEvent.event, share)
                }}
              >
                <Box
                  accessibilityRole="button"
                  accessibilityLabel={t('Partager')}
                  className="min-w-[44px] min-h-[44px] items-center justify-center"
                >
                  <FeatherIcon name="share-2" size={18} />
                </Box>
              </MenuView>
            ) : undefined
          }
        />
      }
    >
      <SheetScrollView key={selectedId} contentContainerStyle={{ padding: 16 }}>
        {content}
      </SheetScrollView>
    </ContextualSheet>
  )
}
