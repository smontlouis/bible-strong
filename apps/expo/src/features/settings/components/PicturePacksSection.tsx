import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TouchableOpacity } from 'react-native'

import Box from '~common/ui/Box'
import Checkbox from '~common/ui/Checkbox'
import { FeatherIcon } from '~common/ui/Icon'
import { ListSeparator } from '~common/ui/ListSection'
import { ProgressBar } from '~common/ui/ProgressBar'
import Text from '~common/ui/Text'
import type { PicturePack } from '../usePicturePacks'
import DownloadSectionHeader from './DownloadSectionHeader'
import { DOWNLOAD_LIST_LAYOUT } from './downloadListLayout'

const PicturePackItem = ({
  pack,
  isSelected,
  onToggleSelect,
}: {
  pack: PicturePack
  isSelected: boolean
  onToggleSelect: () => void
}) => (
  <TouchableOpacity
    accessibilityLabel={pack.title}
    accessibilityHint={pack.subtitle}
    accessibilityRole="checkbox"
    accessibilityState={{ checked: isSelected, busy: pack.progress !== undefined }}
    onPress={onToggleSelect}
    activeOpacity={0.7}
  >
    <Box
      className={`min-h-[64px] flex-row items-start py-[12px] ${isSelected ? 'bg-light-primary' : ''}`}
      style={{ paddingHorizontal: DOWNLOAD_LIST_LAYOUT.cardPaddingHorizontal }}
    >
      <Box className="w-[28px] mr-[8px] items-center">
        <Checkbox checked={isSelected} size={22} />
      </Box>
      <Box className="flex-[1]">
        <Box className="flex-row items-center">
          <Text
            numberOfLines={1}
            className={`text-[16px] shrink ${pack.isDownloaded ? 'text-link' : 'text-default'}`}
          >
            {pack.title}
          </Text>
          {pack.isDownloaded && (
            <Box className="ml-[5px]">
              <FeatherIcon name="cloud" size={14} color="primary" />
            </Box>
          )}
        </Box>
        <Text className="text-[10px] text-tertiary mt-[2px]">{pack.subtitle}</Text>
        {pack.progress !== undefined && (
          <Box className="mt-[8px]">
            <ProgressBar progress={pack.progress} />
          </Box>
        )}
      </Box>
    </Box>
  </TouchableOpacity>
)

/**
 * The pictures, selected as the Resources are. Their section stands before the long lists of the
 * languages, one line high until it is opened or a pack is coming.
 */
const PicturePacksSection = ({
  packs,
  forceExpanded,
  selectedItems,
  onToggleSelect,
}: {
  packs: PicturePack[]
  forceExpanded: boolean
  selectedItems: ReadonlySet<string>
  onToggleSelect: (id: string) => void
}) => {
  const { t } = useTranslation()
  const [collapsed, setCollapsed] = useState<boolean>()
  if (!packs.length) return null
  const isCollapsed =
    !forceExpanded && (collapsed ?? packs.every(pack => pack.progress === undefined))

  return (
    <>
      <DownloadSectionHeader
        title={t('downloads.section.pictures')}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setCollapsed(!isCollapsed)}
        downloadedCount={packs.filter(pack => pack.isDownloaded).length}
        totalCount={packs.length}
      />
      {!isCollapsed && (
        <Box className="border-continuous mx-[20px] mb-[22px] bg-surface rounded-[16px] overflow-hidden">
          {packs.map((pack, index) => (
            <Box key={pack.id}>
              {index > 0 && <ListSeparator inset={DOWNLOAD_LIST_LAYOUT.itemTextInset} />}
              <PicturePackItem
                pack={pack}
                isSelected={selectedItems.has(pack.id)}
                onToggleSelect={() => onToggleSelect(pack.id)}
              />
            </Box>
          ))}
        </Box>
      )}
    </>
  )
}

export default PicturePacksSection
