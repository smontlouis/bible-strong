import { useAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { Sheet, SheetHeader, SheetView } from '~common/sheet'
import { HStack, TouchableBox, VStack } from '~common/ui/Box'
import { IonIcon } from '~common/ui/Icon'
import SegmentedControl from '~common/ui/SegmentedControl'
import Text from '~common/ui/Text'
import { useSheet } from '~helpers/useSheet'
import { ttsSpeedAtom } from '../atoms'
import {
  TTS_SPEED_MAX,
  TTS_SPEED_MIN,
  TTS_SPEED_PRESETS,
  formatTtsSpeed,
  normalizeTtsSpeed,
  stepTtsSpeed,
} from '../ttsSpeed'
import PlayerOption from './PlayerOption'

const presetOptions = TTS_SPEED_PRESETS.map(preset => ({
  value: String(preset),
  label: formatTtsSpeed(preset),
}))

const StepButton = ({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'remove' | 'add'
  label: string
  disabled: boolean
  onPress: () => void
}) => (
  <TouchableBox
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    className="overflow-hidden border-continuous w-[52px] h-[52px] rounded-full items-center justify-center bg-opacity5"
    style={{ opacity: disabled ? 0.4 : 1 }}
  >
    <IonIcon name={icon} size={26} color="default" />
  </TouchableBox>
)

/**
 * The reading speed of the synthesized voice, set by steps of 0.05 between 0.5 and 2, with a few
 * shortcuts: the usual presets were too coarse for some listeners (x1 too fast, x0.75 too slow).
 */
const TTSSpeedButton = () => {
  const { t } = useTranslation()
  const [storedSpeed, setSpeed] = useAtom(ttsSpeedAtom)
  const speed = normalizeTtsSpeed(storedSpeed)
  const { ref, open } = useSheet()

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
        <SheetView className="px-[20px] pt-[10px] pb-[30px] gap-[24px]">
          <HStack className="items-center justify-between">
            <StepButton
              icon="remove"
              label={t('audio.slower')}
              disabled={speed <= TTS_SPEED_MIN}
              onPress={() => setSpeed(stepTtsSpeed(speed, -1))}
            />
            <VStack className="items-center">
              <Text
                className="text-[34px] font-bold"
                style={{ fontVariant: ['tabular-nums'] }}
                accessibilityLiveRegion="polite"
              >
                {formatTtsSpeed(speed)}
              </Text>
            </VStack>
            <StepButton
              icon="add"
              label={t('audio.faster')}
              disabled={speed >= TTS_SPEED_MAX}
              onPress={() => setSpeed(stepTtsSpeed(speed, 1))}
            />
          </HStack>
          <SegmentedControl
            options={presetOptions}
            value={String(speed)}
            onChange={value => setSpeed(Number(value))}
          />
        </SheetView>
      </Sheet>
    </>
  )
}

export default TTSSpeedButton
