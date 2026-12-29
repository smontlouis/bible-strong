// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
import Box from '~common/ui/Box'
import { useKidsLanguage } from '~state/resourcesLanguage'
import {
  LINE_HEIGHT_NAMES,
  PAGE_TONE_NAMES,
  PAGE_TONES,
  TEXT_SCALES,
  useKidsReading,
} from '../kidsReading'
import { KIDS } from '../kidsTheme'
import { KidsText } from '../KidsUi'
import { useKidsToldLanguages } from '../useKidsCatalog'

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <Box className="mt-[20px]">
    <KidsText face="title" size={16} color={KIDS.soft} className="mb-[9px]">
      {label}
    </KidsText>
    <Box className="flex-row items-center gap-[10px]">{children}</Box>
  </Box>
)

const Choice = ({
  label,
  selected,
  background = KIDS.cream,
  color = KIDS.ink,
  onPress,
}: {
  label: string
  selected: boolean
  background?: string
  color?: string
  onPress: () => void
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected }}
    onPress={onPress}
    style={{
      flex: 1,
      minHeight: 50,
      borderRadius: 25,
      paddingHorizontal: 6,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: background,
      borderWidth: 3,
      borderColor: selected ? KIDS.orange : KIDS.line,
    }}
  >
    <KidsText face="title" size={16} color={color} numberOfLines={1}>
      {label}
    </KidsText>
  </Pressable>
)

/** The letters' size, a step at a time. */
const SizeButton = ({
  letters,
  label,
  disabled,
  onPress,
}: {
  letters: number
  label: string
  disabled: boolean
  onPress: () => void
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => ({
      width: 64,
      height: 50,
      borderRadius: 25,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: KIDS.cream,
      opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
    })}
  >
    <KidsText face="heavy" size={letters} maxFontSizeMultiplier={1}>
      A
    </KidsText>
  </Pressable>
)

/** How a story's pages are written: the size of the letters, the room between lines, the paper. */
const ReadingSheet = ({ sensitive }: { sensitive: boolean }) => {
  const { t } = useTranslation()
  const { settings, change, scale, line, tone } = useKidsReading()
  const [language] = useKidsLanguage()
  const told = useKidsToldLanguages().includes(language)
  const last = TEXT_SCALES.length - 1
  return (
    <Box className="px-[22px] pt-[24px]">
      <KidsText accessibilityRole="header" face="heavy" size={28} className="pr-[60px]">
        {t('kids.reading.title')}
      </KidsText>
      <View
        className="mt-[16px] rounded-[20px] px-[18px] justify-center overflow-hidden"
        style={{ height: 112, backgroundColor: tone.paper, borderWidth: 2, borderColor: KIDS.line }}
      >
        <KidsText size={23 * scale} line={line} color={tone.ink} numberOfLines={2}>
          {t('kids.reading.sample')}
        </KidsText>
      </View>
      <Row label={t('kids.reading.size')}>
        <SizeButton
          letters={16}
          label={t('kids.reading.smaller')}
          disabled={settings.size <= 0}
          onPress={() => change({ size: settings.size - 1 })}
        />
        <Box
          accessible
          accessibilityLabel={t('kids.pageOf', {
            page: settings.size + 1,
            total: TEXT_SCALES.length,
          })}
          className="flex-1 flex-row items-center justify-center gap-[10px]"
        >
          {TEXT_SCALES.map((step, index) => (
            <Box
              key={step}
              className="rounded-full"
              style={{
                width: 7 + index * 2,
                height: 7 + index * 2,
                backgroundColor: index <= settings.size ? KIDS.orange : KIDS.line,
              }}
            />
          ))}
        </Box>
        <SizeButton
          letters={27}
          label={t('kids.reading.larger')}
          disabled={settings.size >= last}
          onPress={() => change({ size: settings.size + 1 })}
        />
      </Row>
      <Row label={t('kids.reading.lines')}>
        {LINE_HEIGHT_NAMES.map(name => (
          <Choice
            key={name}
            label={t(`kids.reading.line.${name}`)}
            selected={settings.line === name}
            onPress={() => change({ line: name })}
          />
        ))}
      </Row>
      <Row label={t('kids.reading.paper')}>
        {PAGE_TONE_NAMES.map(name => (
          <Choice
            key={name}
            label={t(`kids.reading.tone.${name}`)}
            selected={settings.tone === name}
            background={PAGE_TONES[name].paper}
            color={PAGE_TONES[name].ink}
            onPress={() => change({ tone: name })}
          />
        ))}
      </Row>
      {told && (
        <Row label={t('kids.reading.told')}>
          <Choice
            label={t('kids.reading.told.coloured')}
            selected={!settings.plainWhenTold}
            onPress={() => change({ plainWhenTold: false })}
          />
          <Choice
            label={t('kids.reading.told.plain')}
            selected={!!settings.plainWhenTold}
            onPress={() => change({ plainWhenTold: true })}
          />
        </Row>
      )}
      {sensitive && (
        <Row label={t('kids.reading.sensitive')}>
          <Choice
            label={t('kids.reading.sensitive.shown')}
            selected={!settings.hideSensitive}
            onPress={() => change({ hideSensitive: false })}
          />
          <Choice
            label={t('kids.reading.sensitive.hidden')}
            selected={!!settings.hideSensitive}
            onPress={() => change({ hideSensitive: true })}
          />
        </Row>
      )}
    </Box>
  )
}

export default ReadingSheet
