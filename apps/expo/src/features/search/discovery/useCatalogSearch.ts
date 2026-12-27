import { useDispatch, useSelector } from 'react-redux'
import { fetchPlans } from '~redux/modules/plan'
import type { AppDispatch } from '~redux/store'
import type { RootState } from '~redux/modules/reducer'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getEditorialKind } from '~features/plans/readingCalendar'
import { useComputedPlanItems } from '~features/plans/plan.hooks'
import { timelineEventsQueryOptions } from '~features/timeline/timelineEventsQuery'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { formatPassageMediaDuration, getPassageMediaVideos } from '~features/bible/passageMedia'
import { staticResourceQueryOptions } from '~helpers/queryOptions'
import useConnection from '~helpers/useConnection'
import useLanguage from '~helpers/useLanguage'
import { useResourceLanguage } from '~state/resourcesLanguage'
import { matchesQuery } from '../shared/matchesQuery'
import { catalogScopes, type CatalogScope } from './catalogScopes'
import { indexEntities, searchEntities } from './entitySearch'
import {
  searchCommentaries,
  searchTimeline,
  searchVideos,
  type CatalogResult,
} from './catalogSearch'

export function useCatalogSearch(
  query: string,
  scope?: CatalogScope,
  enabled = true,
  selectedScopes?: readonly CatalogScope[]
) {
  const includes = (type: CatalogScope) =>
    enabled && (!scope || scope === type) && (!selectedScopes || selectedScopes.includes(type))
  const { t, i18n } = useTranslation()
  const savedPlans = useComputedPlanItems()
  const cachedPlans = useSelector((state: RootState) => state.plan.onlinePlans)
  const dispatch = useDispatch<AppDispatch>()
  const catalog = useQuery({
    queryKey: ['search-plan-catalog'],
    queryFn: async () => {
      const action = await dispatch(fetchPlans({ reuseRecent: true }))
      if (fetchPlans.fulfilled.match(action)) return action.payload
      // A recent catalog was not read again: the one in the store is used.
      if (action.meta.condition) return null
      throw action.error
    },
    enabled: includes('plan'),
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
  const plans = [
    ...savedPlans,
    ...(catalog.data ?? cachedPlans).filter(
      plan => !savedPlans.some(saved => saved.id === plan.id)
    ),
  ]
  const timeline = useQuery({
    ...timelineEventsQueryOptions,
    enabled: includes('timeline'),
  })
  const language = useLanguage()
  const resources = useResourceAccess()
  const isConnected = useConnection()
  const [entityLanguage] = useResourceLanguage('STRONG')
  // Every person and place of the Bible is a long list: it is read once something is asked of it.
  const isOnlyScope = catalogScopes.filter(includes).length === 1
  const readsEntities =
    (includes('person') || includes('place')) && (Boolean(query.trim()) || isOnlyScope)
  // The same list as the home's « Au hasard », read once for the session.
  const entities = useQuery({
    queryKey: ['strong-lexicon', 'entities-list', entityLanguage, isConnected],
    queryFn: () => resources.strongLexicon.listEntities(entityLanguage),
    select: indexEntities,
    enabled: readsEntities,
    networkMode: 'always',
    ...staticResourceQueryOptions,
  })
  const isLoading = (type: CatalogScope) => {
    if (!includes(type)) return false
    if (type === 'timeline') return timeline.isFetching
    if (type === 'plan') return catalog.isFetching
    return (type === 'person' || type === 'place') && readsEntities && entities.isFetching
  }
  const hasFailed = (type: CatalogScope) => {
    if (!includes(type)) return false
    if (type === 'timeline') return timeline.isError
    if (type === 'plan') return catalog.isError
    // Offline without its copy, the list is missing as expected: it is said only when asked alone.
    return (
      (type === 'person' || type === 'place') &&
      readsEntities &&
      entities.isError &&
      (isConnected || isOnlyScope)
    )
  }
  const items: CatalogResult[] = enabled
    ? [
        ...(readsEntities && includes('person')
          ? searchEntities(entities.data ?? [], 'person', query, entityLanguage)
          : []),
        ...(readsEntities && includes('place')
          ? searchEntities(entities.data ?? [], 'place', query, entityLanguage)
          : []),
        ...(includes('commentary') ? searchCommentaries(query, i18n.language) : []),
        ...(includes('plan')
          ? plans
              .filter(plan => matchesQuery(query, plan.title))
              .map(plan => ({
                id: `plan:${plan.id}`,
                title: plan.title,
                subtitle: t(
                  getEditorialKind(plan) === 'daily-meditation'
                    ? 'dailyReading.collection'
                    : 'readingPlans.tab'
                ),
                type: 'plan' as const,
                tab: {
                  type: 'plan' as const,
                  title: plan.title,
                  isRemovable: true,
                  data: { planId: plan.id },
                },
              }))
          : []),
        ...(includes('timeline') ? searchTimeline(timeline.data ?? [], query, i18n.language) : []),
        ...(includes('video')
          ? searchVideos(getPassageMediaVideos(language), query, formatPassageMediaDuration)
          : []),
      ]
    : []
  return {
    items,
    loading: catalogScopes.filter(isLoading),
    errors: catalogScopes.filter(hasFailed),
    retry: () => {
      if (includes('timeline')) void timeline.refetch()
      if (includes('plan')) void catalog.refetch()
      if (readsEntities && entities.isError) void entities.refetch()
    },
  }
}
