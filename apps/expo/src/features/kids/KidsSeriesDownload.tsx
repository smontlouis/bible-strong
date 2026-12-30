// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'

import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import { useConnectionStatus } from '~helpers/useConnection'

import { keepSeries, removeSeries, removeVoices, useSeriesDownload } from './kidsFiles'
import { keepsFiles } from './kidsStorage'
import { KIDS } from './kidsTheme'
import { KidsIcon, KidsText } from './KidsUi'
import { useKeepableVoices } from './listen/useKidsVoiceAccess'

export const megabytes = (bytes: number) => Math.max(1, Math.round(bytes / 1_000_000))

/** Keeps the pictures and the voices of a series on the device, and says how far they have come. */
const SeriesDownload = ({ seriesKey }: { seriesKey: string }) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const offline = useConnectionStatus() === 'offline'
  const voices = useKeepableVoices(seriesKey)
  const { state, total, bytes, keptBytes, voicesOnly } = useSeriesDownload(seriesKey, voices)
  // The Web keeps no pack: the browser's cache stands in for it.
  if (!keepsFiles || !total) return null

  const come = keptBytes / bytes
  // What is left to bring, or what removing it gives back.
  const size = t('downloads.size.mb', {
    value: megabytes(state === 'here' ? bytes : bytes - keptBytes),
  })
  const away = offline && state !== 'here'
  const label = away
    ? t('kids.download.offline')
    : state === 'here'
      ? t('kids.download.here')
      : state === 'away'
        ? t(voicesOnly ? 'kids.download.voices' : 'kids.download.offer', { size })
        : state === 'paused'
          ? t('kids.download.resume', { size })
          : t('kids.download.coming', { percent: Math.floor(come * 100) })

  const press = async () => {
    if (state === 'away' || state === 'paused') return keepSeries(seriesKey, voices)
    if (state === 'coming') return voicesOnly ? removeVoices(seriesKey) : removeSeries(seriesKey)
    const confirmed = await confirm({
      title: t('kids.download.removeTitle'),
      message: t('kids.download.removeMessage', { size }),
      cancelLabel: t('Annuler'),
      confirmLabel: t('Supprimer'),
      destructive: true,
    })
    if (confirmed) await removeSeries(seriesKey)
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={state === 'coming' ? t('kids.download.stop') : undefined}
      disabled={away}
      onPress={() => void press()}
      hitSlop={8}
      className="self-center flex-row items-center gap-[7px] h-[34px] rounded-full overflow-hidden mt-[24px] pl-[11px] pr-[15px]"
      style={({ pressed }) => ({
        backgroundColor: KIDS.white,
        borderWidth: 1.5,
        borderColor: KIDS.line,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      {state === 'coming' && (
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${come * 100}%`,
            backgroundColor: '#ffe9ad',
          }}
        />
      )}
      <KidsIcon
        name={
          away ? 'cloud' : state === 'here' ? 'check' : state === 'coming' ? 'close' : 'download'
        }
        size={17}
        weight={2.6}
        color={state === 'here' ? '#3f7a1d' : KIDS.soft}
      />
      <KidsText face="title" size={15} color="#5a4a3a" numberOfLines={1}>
        {label}
      </KidsText>
    </Pressable>
  )
}

export default SeriesDownload
