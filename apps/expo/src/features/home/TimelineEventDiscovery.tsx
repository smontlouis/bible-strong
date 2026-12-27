import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { calculateLabel } from '~features/timeline/constants'
import { timelineEventsQueryOptions } from '~features/timeline/timelineEventsQuery'
import { getTimelineImageUri } from '~features/timeline/timelineImage'
import {
  useTimelineEventPicture,
  useTimelinePaintings,
} from '~features/timeline/useTimelinePaintings'
import useTimelineLanguage from '~features/timeline/useTimelineLanguage'
import type { TimelineEvent } from '~features/timeline/types'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import DiscoveryPicture from './DiscoveryPicture'
import ResourceDiscoveryEntry from './ResourceDiscoveryEntry'
import { drawTimelineEvent } from './discoveryDraws'
import { WidgetLoading } from './widget'

const EventPicture = ({ event, height }: { event: TimelineEvent; height: number }) => {
  const uri = useTimelineEventPicture(event.slug, getTimelineImageUri(event.image), 'w256')
  return <DiscoveryPicture uri={uri} height={height} />
}

/**
 * An event of the timeline at random, painted when it can be (ADR-0096), with its date; it opens
 * the event. The list of events ships with the app, so the card needs no download.
 */
const TimelineEventDiscovery = () => {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const pushRoute = usePushRouteOnce()
  const language = useTimelineLanguage()
  const { paintings, known } = useTimelinePaintings()
  const drawKey = ['home-timeline-random', known]

  const drawQuery = useQuery({
    queryKey: drawKey,
    queryFn: async (): Promise<TimelineEvent | null> => {
      const sections = await queryClient.fetchQuery(timelineEventsQueryOptions)
      const previous = queryClient.getQueryData<TimelineEvent | null>(drawKey)
      return drawTimelineEvent(sections, slug => Boolean(paintings?.[slug]), previous?.slug) ?? null
    },
    networkMode: 'always',
    // Waits for the paintings' catalog, so the first draw is not taken among unpainted events.
    enabled: known,
    staleTime: Infinity,
  })
  const event = drawQuery.data

  if (!event) return <WidgetLoading />

  return (
    <ResourceDiscoveryEntry
      category={t('home.discovery.event')}
      title={language === 'en' ? event.titleEn || event.title : event.title}
      subtitle={String(calculateLabel(event.start, event.end, language))}
      renderMedia={height => <EventPicture event={event} height={height} />}
      detail={{
        onPress: () => pushRoute({ pathname: '/event', params: { slug: event.slug, language } }),
      }}
      isRefreshing={drawQuery.isFetching}
      onShuffle={() => void drawQuery.refetch()}
    />
  )
}

export default TimelineEventDiscovery
