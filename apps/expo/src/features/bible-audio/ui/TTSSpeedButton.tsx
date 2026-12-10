import { Slider } from '@expo/ui/community/slider'
import { useAtom } from 'jotai/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Sheet, SheetHeader, SheetView } from '~common/sheet'
import { HStack, TouchableBox } from '~common/ui/Box'
import SegmentedControl from '~common/ui/SegmentedControl'
import Text from '~common/ui/Text'
import { useSheet } from '~helpers/useSheet'
import { resolveThemeColor } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { ttsSpeedAtom } from '../atoms'
import {
  TTS_SPEED_MAX,
  TTS_SPEED_MIN,
  TTS_SPEED_PRESETS,
  TTS_SPEED_STEP,
  formatTtsSpeed,
  normalizeTtsSpeed,
} from '../ttsSpeed'
import PlayerOption from './PlayerOption'

/** How long the thumb rests before the voice takes the new speed: each change restarts the verse. */
const COMMIT_DELAY_MS = 300

const presetOptions = TTS_SPEED_PRESETS.map(preset => ({
  value: String(preset),
  label: formatTtsSpeed(preset),
}))

/**
 * The reading speed of the synthesized voice, on the platform's own slider (SwiftUI, Material 3,
 * or a range input on the Web), by steps of 0.05 between 0.5 and 2, with a few shortcuts below:
 * the fixed presets alone were too coarse for some listeners (x1 too fast, x0.75 too slow).
 */
const TTSSpeedButton = () => {
  const { t } = useTranslation()
  const theme = useTheme()
  const [storedSpeed, setSpeed] = useAtom(ttsSpeedAtom)
  const speed = normalizeTtsSpeed(storedSpeed)
  const { ref, open } = useSheet()

  // While the thumb moves, the value shows at once but reaches the voice only once it rests.
  const [draft, setDraft] = useState<number | null>(null)
  const commitTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelCommit = () => {
    if (commitTimer.current) clearTimeout(commitTimer.current)
    commitTimer.current = null
  }
  useEffect(() => cancelCommit, [])

  const onSlide = (value: number) => {
    const next = normalizeTtsSpeed(value)
    setDraft(next)
    cancelCommit()
    commitTimer.current = setTimeout(() => {
      commitTimer.current = null
      setSpeed(next)
      setDraft(null)
    }, COMMIT_DELAY_MS)
  }

  const onPreset = (value: string) => {
    cancelCommit()
    setDraft(null)
    setSpeed(Number(value))
  }

  const shown = draft ?? speed

  return (
    <>
      <TouchableBox
        className="overflow-hidden border-continuous"
        onPress={() => open()}
        accessibilityRole="button"
        accessibilityLabel={`${t('audio.speed')}: ${formatTtsSpeed(speed)}`}
      >
        <PlayerOption isActive={speed !== 1} value={formatTtsSpeed(speed)} />
      </TouchableBox>
      <Sheet
        ref={ref}
        snapPoints={['auto']}
        header={<SheetHeader title={t('audio.speed')} centerTitle />}
      >
        <SheetView className="px-[20px] pt-[10px] pb-[30px] gap-[20px]">
          <Text
            className="text-[34px] font-bold text-center"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {formatTtsSpeed(shown)}
          </Text>
          <HStack className="items-center gap-[12px]">
            <Text className="text-grey text-[13px] font-semibold">
              {formatTtsSpeed(TTS_SPEED_MIN)}
            </Text>
            <Slider
              value={speed}
              minimumValue={TTS_SPEED_MIN}
              maximumValue={TTS_SPEED_MAX}
              step={TTS_SPEED_STEP}
              minimumTrackTintColor={resolveThemeColor(theme, 'primary')}
              accessibilityLabel={t('audio.speed')}
              onValueChange={onSlide}
              style={{ flex: 1 }}
            />
            <Text className="text-grey text-[13px] font-semibold">
              {formatTtsSpeed(TTS_SPEED_MAX)}
            </Text>
          </HStack>
          <SegmentedControl options={presetOptions} value={String(shown)} onChange={onPreset} />
        </SheetView>
      </Sheet>
    </>
  )
}

export default TTSSpeedButton
