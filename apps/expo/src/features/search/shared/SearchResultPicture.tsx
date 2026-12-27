import DiscoveryPicture from '~features/home/DiscoveryPicture'
import StrongEntityAvatar from '~features/lexique/StrongEntityAvatar'
import type { CatalogPicture } from '../discovery/catalogSearch'

const PICTURE_HEIGHT = 44
const VIDEO_ASPECT_RATIO = 16 / 9

/** Between the picture of a result and its text. */
export const SEARCH_PICTURE_GAP = 12

/** What the picture of a result takes before its text, its gap included. */
export const getPictureInset = (picture?: CatalogPicture) =>
  picture
    ? Math.round(PICTURE_HEIGHT * (picture.kind === 'video' ? VIDEO_ASPECT_RATIO : 1)) +
      SEARCH_PICTURE_GAP
    : 0

/** The portrait of a person, the painting of a place or the still of a video, before its name. */
const SearchResultPicture = ({ picture }: { picture: CatalogPicture }) =>
  picture.kind === 'entity' ? (
    <StrongEntityAvatar
      uniqueName={picture.uniqueName}
      category={picture.category}
      type={picture.type}
      size={PICTURE_HEIGHT}
    />
  ) : (
    <DiscoveryPicture
      uri={picture.uri}
      blurhash={picture.blurhash}
      height={PICTURE_HEIGHT}
      aspectRatio={VIDEO_ASPECT_RATIO}
    />
  )

export default SearchResultPicture
