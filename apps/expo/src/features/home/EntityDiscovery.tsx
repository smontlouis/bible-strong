import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { resourceFailureFromAccessError } from '~features/resources/resourceFailure'
import StrongEntityAvatar from '~features/lexique/StrongEntityAvatar'
import { useEntityPortraitCatalog } from '~features/lexique/entityPortraitManifest'
import { staticResourceQueryOptions } from '~helpers/queryOptions'
import useConnection from '~helpers/useConnection'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { useResourceLanguage } from '~state/resourcesLanguage'
import ResourceDiscoveryEntry from './ResourceDiscoveryEntry'
import { drawEntity } from './discoveryDraws'
import { WidgetContainer, WidgetLoading } from './widget'
import type { StrongLexiconListedEntity } from '@bible-strong/resource-domain/strong-lexicon'

/**
 * A character or a place of the Bible at random, with its portrait or its painting: drawn from
 * the painted ones (ADR-0089), and opening its entity page.
 */
const EntityDiscovery = ({ category }: { category: 'person' | 'place' }) => {
  const { t } = useTranslation()
  const resources = useResourceAccess()
  const queryClient = useQueryClient()
  const pushRoute = usePushRouteOnce()
  const [language] = useResourceLanguage('STRONG')
  const isConnected = useConnection()
  const catalog = useEntityPortraitCatalog()
  const listKey = ['strong-lexicon', 'entities-list', language, isConnected]
  const drawKey = ['home-entity-random', category, language, isConnected, Boolean(catalog)]

  const drawQuery = useQuery({
    queryKey: drawKey,
    queryFn: async (): Promise<StrongLexiconListedEntity | null> => {
      const entities = await queryClient.fetchQuery({
        queryKey: listKey,
        queryFn: () => resources.strongLexicon.listEntities(language),
        ...staticResourceQueryOptions,
      })
      const previous = queryClient.getQueryData<StrongLexiconListedEntity | null>(drawKey)
      return (
        drawEntity(
          entities,
          category,
          uniqueName => Boolean(catalog?.entities[uniqueName]),
          previous?.uniqueName
        ) ?? null
      )
    },
    networkMode: 'always',
    // A remount (the home switching layout as its width changes) keeps the draw; the shuffle
    // button draws again by refetching.
    staleTime: Infinity,
  })
  const entity = drawQuery.data
  const resourceTitle = t('home.discovery.entities')

  if (drawQuery.isError || (drawQuery.isSuccess && !entity)) {
    return (
      <WidgetContainer>
        <ResourceUnavailableView
          title={resourceTitle}
          failure={
            drawQuery.isError
              ? resourceFailureFromAccessError(drawQuery.error)
              : { cause: 'not-found', recoveries: [] }
          }
          size="small"
          onRetry={() => void drawQuery.refetch()}
        />
      </WidgetContainer>
    )
  }

  if (drawQuery.isPending || !entity) return <WidgetLoading />

  return (
    <ResourceDiscoveryEntry
      category={t(category === 'person' ? 'home.discovery.person' : 'home.discovery.place')}
      title={entity.name}
      subtitle={entity.brief || undefined}
      renderMedia={size => (
        <StrongEntityAvatar
          uniqueName={entity.uniqueName}
          category={entity.category}
          type={entity.type}
          size={size}
        />
      )}
      detail={{
        onPress: () =>
          pushRoute({
            pathname: '/strong/entity',
            params: { entityKey: entity.uniqueName, language },
          }),
      }}
      isRefreshing={drawQuery.isFetching}
      onShuffle={() => void drawQuery.refetch()}
    />
  )
}

export default EntityDiscovery
