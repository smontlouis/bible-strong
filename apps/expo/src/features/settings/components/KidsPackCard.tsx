import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { TouchableOpacity } from 'react-native'

import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import Box from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'
import { ProgressBar } from '~common/ui/ProgressBar'
import Text from '~common/ui/Text'
import { isKidsEnabled } from '~features/kids/kidsConfig'
import {
  keepAllSeries,
  removeAllSeries,
  syncKidsFiles,
  useAllDownloads,
} from '~features/kids/kidsFiles'
import { useKidsCatalog } from '~features/kids/useKidsCatalog'

const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 }

/**
 * The pictures of the children's stories (ADR-0133): all of them for a trip, and the way to give
 * back what they take. Each series also has its own button, on its page.
 */
const Pack = ({ downloadsDisabled }: { downloadsDisabled: boolean }) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  // The index says which pictures there are.
  const { data: catalog } = useKidsCatalog()
  const { state, asked, done, total, bytes, keptBytes } = useAllDownloads()

  // Opening the screen resumes a download left incomplete.
  useEffect(() => {
    if (catalog && asked && !downloadsDisabled) void syncKidsFiles()
  }, [catalog, asked, downloadsDisabled])

  if (!catalog || !total) return null

  const size = (value: number) =>
    t('downloads.size.mb', { value: Math.max(1, Math.round(value / 1_000_000)) })
  const title = t('downloads.kidsPack.title')
  const subtitle =
    state === 'here'
      ? t('downloads.kidsPack.done', { size: size(bytes) })
      : asked
        ? t('downloads.kidsPack.progress', { done: size(keptBytes), total: size(bytes) })
        : keptBytes
          ? t('downloads.kidsPack.partial', { done: size(keptBytes), total: size(bytes) })
          : t('downloads.kidsPack.offer', { size: size(bytes) })

  const remove = async () => {
    const confirmed = await confirm({
      title: t('Attention'),
      message: t('downloads.deleteConfirm'),
      cancelLabel: t('Non'),
      confirmLabel: t('Oui'),
      destructive: true,
    })
    if (confirmed) await removeAllSeries()
  }

  return (
    <Card className="mx-[20px] mb-[16px] p-[16px] flex-row items-center gap-[14px]">
      <IconTile tint="primary" size={40}>
        <FeatherIcon name="book-open" size={20} color="primary" />
      </IconTile>
      <Box className="overflow-hidden border-continuous flex-[1]">
        <Text className="text-[15px] font-bold text-default">{title}</Text>
        <Text className="text-[12px] text-tertiary mt-[2px]">{subtitle}</Text>
        {asked && state !== 'here' && (
          <Box className="overflow-hidden border-continuous mt-[10px]">
            <ProgressBar progress={done / total} />
          </Box>
        )}
      </Box>
      {!asked && state !== 'here' && (
        <TouchableOpacity
          accessibilityLabel={t('accessibility.downloadItem', { item: title })}
          accessibilityRole="button"
          accessibilityState={{ disabled: downloadsDisabled }}
          disabled={downloadsDisabled}
          onPress={() => void keepAllSeries()}
          hitSlop={HIT_SLOP}
          style={{ padding: 4 }}
        >
          <FeatherIcon
            name={downloadsDisabled ? 'wifi-off' : 'download-cloud'}
            size={18}
            color={downloadsDisabled ? 'tertiary' : 'primary'}
          />
        </TouchableOpacity>
      )}
      {(asked || keptBytes > 0) && (
        <TouchableOpacity
          accessibilityLabel={t('accessibility.deleteDownload', { item: title })}
          accessibilityRole="button"
          onPress={() => void remove()}
          hitSlop={HIT_SLOP}
          style={{ padding: 4 }}
        >
          <FeatherIcon name="trash-2" size={16} color="quart" />
        </TouchableOpacity>
      )}
    </Card>
  )
}

const KidsPackCard = (props: { downloadsDisabled: boolean }) =>
  isKidsEnabled ? <Pack {...props} /> : null

export default KidsPackCard
