import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { useVersionRecordings } from '~features/bible-audio/audioCatalog'
import { TESTAMENT_LABEL_KEYS } from '~helpers/bibleBookCatalog'
import type { Version } from '~helpers/bibleVersions'

type VersionTag = {
  key: 'testament' | 'audio' | 'strong' | 'interlinear'
  label: string
  /** What a screen reader says, when the label alone is too short. */
  spokenLabel?: string
}

/** What a version offers besides its text, in the order of its tags. */
export const useVersionTags = (
  version: Version,
  { strong = false, interlinear = false }: { strong?: boolean; interlinear?: boolean } = {}
): VersionTag[] => {
  const { t } = useTranslation()
  const recordingCount = useVersionRecordings(version.id).length
  const tags: VersionTag[] = []

  if (version.testament) {
    tags.push({ key: 'testament', label: t(TESTAMENT_LABEL_KEYS[version.testament]) })
  }
  if (recordingCount === 1) tags.push({ key: 'audio', label: t('bibleAudio.recorded') })
  if (recordingCount > 1) {
    tags.push({
      key: 'audio',
      label: `${t('bibleAudio.recorded')} · ${recordingCount}`,
      spokenLabel: t('bibleAudio.recordingCount', { count: recordingCount }),
    })
  }
  if (strong) tags.push({ key: 'strong', label: t('versionSelector.strongTag') })
  if (interlinear) tags.push({ key: 'interlinear', label: t('versionSelector.interlinearTag') })

  return tags
}

const SERIF_FONT = Platform.OS === 'android' ? 'serif' : 'Georgia'

const VersionTagMark = ({ tag }: { tag: VersionTag['key'] }) => {
  if (tag === 'testament') return null
  if (tag === 'audio') return <FeatherIcon name="volume-2" size={10} color="grey" />
  return (
    <Text
      className="text-[11px] leading-[14px] font-bold text-grey"
      style={{ fontFamily: SERIF_FONT }}
    >
      {tag === 'strong' ? 'S' : 'I'}
    </Text>
  )
}

/** The tags, all of one height and one colour, wherever a version is described. */
const VersionTags = ({ tags }: { tags: VersionTag[] }) =>
  tags.map(tag => (
    <Box
      key={tag.key}
      accessible
      accessibilityLabel={tag.spokenLabel ?? tag.label}
      className="overflow-hidden border-continuous flex-row items-center gap-[3px] h-[18px] rounded-full bg-opacity5 px-[7px]"
    >
      <VersionTagMark tag={tag.key} />
      <Text className="text-[10px] leading-[14px] text-grey">{tag.label}</Text>
    </Box>
  ))

/** The same tags on a line of their own; nothing when the version has none. */
export const VersionTagLine = ({
  version,
  strong,
  interlinear,
}: {
  version: Version
  strong?: boolean
  interlinear?: boolean
}) => {
  const tags = useVersionTags(version, { strong, interlinear })
  if (!tags.length) return null
  return (
    <Box className="flex-row items-center flex-wrap gap-[5px]">
      <VersionTags tags={tags} />
    </Box>
  )
}

export default VersionTags
