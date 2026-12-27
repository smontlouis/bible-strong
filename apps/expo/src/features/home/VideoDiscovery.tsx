import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import {
  formatPassageMediaDuration,
  getPassageMediaVideos,
  type PassageMediaVideo,
} from '~features/bible/passageMedia'
import { PASSAGE_MEDIA_PLAYER_PATH } from '~features/passageMediaLibrary/routes'
import useLanguage from '~helpers/useLanguage'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import DiscoveryPicture from './DiscoveryPicture'
import ResourceDiscoveryEntry from './ResourceDiscoveryEntry'
import { pickRandom } from './discoveryDraws'
import { WidgetLoading } from './widget'

/** A BibleProject video at random, from the catalogue that ships with the app; it plays it. */
const VideoDiscovery = () => {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const pushRoute = usePushRouteOnce()
  const language = useLanguage()
  const drawKey = ['home-video-random', language]

  const drawQuery = useQuery({
    queryKey: drawKey,
    queryFn: (): PassageMediaVideo | null => {
      const videos = getPassageMediaVideos(language)
      const previous = queryClient.getQueryData<PassageMediaVideo | null>(drawKey)
      const workId = pickRandom(
        videos.map(video => video.workId),
        previous?.workId
      )
      return videos.find(video => video.workId === workId) ?? null
    },
    networkMode: 'always',
    staleTime: Infinity,
  })
  const video = drawQuery.data

  if (!video) return <WidgetLoading />

  return (
    <ResourceDiscoveryEntry
      category={t('home.discovery.video')}
      title={video.title}
      subtitle={formatPassageMediaDuration(video.durationSeconds)}
      renderMedia={height => (
        <DiscoveryPicture
          uri={video.thumbnailUrl}
          blurhash={video.blurHash}
          height={height}
          aspectRatio={16 / 9}
        />
      )}
      detail={{
        onPress: () =>
          pushRoute({ pathname: PASSAGE_MEDIA_PLAYER_PATH, params: { workId: video.workId } }),
      }}
      isRefreshing={drawQuery.isFetching}
      onShuffle={() => void drawQuery.refetch()}
    />
  )
}

export default VideoDiscovery
