import { Image } from 'expo-image'

import Box from '~common/ui/Box'
import { getEntityAvatarRadius } from '~features/lexique/entityPortraits'

/**
 * The picture of an entry of « Au hasard »: square like the portraits beside it, or in the 16:9 of
 * a video, with the portraits' rounded corners.
 */
const DiscoveryPicture = ({
  uri,
  blurhash,
  height,
  aspectRatio = 1,
}: {
  uri?: string
  blurhash?: string
  height: number
  aspectRatio?: number
}) => (
  <Box
    className="overflow-hidden border-continuous bg-light-grey"
    style={{
      height,
      width: Math.round(height * aspectRatio),
      borderRadius: getEntityAvatarRadius(height),
    }}
  >
    {uri ? (
      <Image
        source={{ uri }}
        placeholder={blurhash ? { blurhash } : undefined}
        placeholderContentFit="cover"
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
        recyclingKey={uri}
        accessible={false}
        style={{ width: '100%', height: '100%' }}
      />
    ) : null}
  </Box>
)

export default DiscoveryPicture
