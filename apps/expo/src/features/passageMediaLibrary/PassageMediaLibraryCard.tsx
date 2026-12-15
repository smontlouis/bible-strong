import { resolveFontFamily, titleFontStyle } from '~themes/styleValues'
import { useTheme as useStylingTheme } from '~themes/ThemeProvider'
import { Image } from 'expo-image'
import Box, { TouchableBox, VStack } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { radii } from '~common/ui/surfaces'
import { formatPassageMediaDuration, type ResolvedPassageMedia } from '~features/bible/passageMedia'

type Props = {
  item: ResolvedPassageMedia
  /** A short line above the title, such as the episode of a series. */
  eyebrow?: string
  /** Shows where the video lands in the Bible after its duration. */
  showReference?: boolean
  thumbnailWidth: number
  onPress: () => void
}

/** A video's thumbnail, in the 16:9 of the player. */
export const VideoThumbnail = ({ item }: { item: ResolvedPassageMedia }) => (
  <Box
    className="border-continuous overflow-hidden bg-light-grey"
    style={{ aspectRatio: 16 / 9, borderRadius: radii.tile }}
  >
    <Image
      source={{ uri: item.thumbnailUrl }}
      placeholder={{ blurhash: item.blurHash }}
      placeholderContentFit="cover"
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={180}
      accessible={false}
      style={{ width: '100%', height: '100%' }}
    />
  </Box>
)

export const videoMeta = (item: ResolvedPassageMedia, showReference = false) =>
  [formatPassageMediaDuration(item.durationSeconds), showReference ? item.reference : '']
    .filter(Boolean)
    .join(' · ')

/** A video in a list: the thumbnail on the left, its title and duration beside it. */
const PassageMediaLibraryCard = ({
  item,
  eyebrow,
  showReference,
  thumbnailWidth,
  onPress,
}: Props) => {
  const stylingTheme = useStylingTheme()

  return (
    <TouchableBox
      className="overflow-hidden border-continuous flex-row items-center gap-[14px] mb-[16px]"
      accessibilityRole="button"
      accessibilityLabel={item.title}
      activeOpacity={0.82}
      onPress={onPress}
    >
      <Box style={{ width: thumbnailWidth }}>
        <VideoThumbnail item={item} />
      </Box>
      <VStack className="overflow-hidden border-continuous flex-[1] gap-[4px] py-[2px]">
        {eyebrow ? <Text className="text-grey text-[13px] leading-[16px]">{eyebrow}</Text> : null}
        <Text
          className="text-[16px] leading-[20px]"
          numberOfLines={2}
          style={titleFontStyle(stylingTheme)}
        >
          {item.title}
        </Text>
        <Text
          className="text-grey text-[12px] leading-[16px]"
          numberOfLines={1}
          style={{ fontFamily: resolveFontFamily(stylingTheme.fontFamily.text) }}
        >
          {videoMeta(item, showReference)}
        </Text>
      </VStack>
    </TouchableBox>
  )
}

export default PassageMediaLibraryCard
