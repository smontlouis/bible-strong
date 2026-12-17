import type { ReactNode, RefObject } from 'react'
import { ScrollView } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch, useSelector } from 'react-redux'
import { LineHeightIcon } from '~common/LineHeightIcon'
import { Sheet, SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import Circle from '~common/ui/Circle'
import { FeatherIcon } from '~common/ui/Icon'
import Switch from '~common/ui/Switch'
import Text from '~common/ui/Text'
import type { RootState } from '~redux/modules/reducer'
import {
  setReadingModeSettings,
  setSettingsPreferredColorScheme,
  setSettingsPreferredDarkTheme,
  setSettingsPreferredLightTheme,
  type ReadingModeMargins,
} from '~redux/modules/user'
import { themeSwatches } from '~themes/themeSwatches'
import { useParamsModalLabels } from './BibleParamsModal'
import { fontOptions } from './BibleFontList'
import {
  READING_MODE_FONT_SIZE_MAX,
  READING_MODE_FONT_SIZE_MIN,
  resolveReadingModeSettings,
} from './readingModeSettings'

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <Box className="px-[20px] py-[10px] gap-[8px]">
    <Text className="text-[13px] text-grey">{label}</Text>
    {children}
  </Box>
)

/** A row of choices, one of them taken. */
const Choices = <Value extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: Value; label: string; content: ReactNode }[]
  value: Value
  onChange: (value: Value) => void
}) => (
  <HStack className="gap-[8px]">
    {options.map(option => {
      const selected = option.value === value
      return (
        <TouchableBox
          key={option.value}
          className={
            selected
              ? 'flex-1 h-[44px] items-center justify-center rounded-[10px] border-2 border-primary'
              : 'flex-1 h-[44px] items-center justify-center rounded-[10px] border border-border'
          }
          accessibilityRole="radio"
          accessibilityState={{ checked: selected }}
          accessibilityLabel={option.label}
          onPress={() => onChange(option.value)}
        >
          {option.content}
        </TouchableBox>
      )
    })}
  </HStack>
)

/**
 * Reading mode's settings, opened by its « Aa » button: the theme (the reader's), and the text of
 * its pages, kept apart from the reader outside reading mode.
 */
export default function ReadingModeSettingsSheet({
  modalRef,
}: {
  modalRef: RefObject<SheetRef | null>
}) {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const insets = useSafeAreaInsets()
  const { preferredColorSchemeToString, preferredLightThemeToString, preferredDarkThemeToString } =
    useParamsModalLabels()
  const readerFontFamily = useSelector((state: RootState) => state.user.fontFamily)
  const readerSettings = useSelector((state: RootState) => state.user.bible.settings)
  const reading = resolveReadingModeSettings(
    { ...readerSettings, fontFamily: readerFontFamily },
    readerSettings.readingMode
  )
  const set = (change: Parameters<typeof setReadingModeSettings>[0]) => {
    dispatch(setReadingModeSettings(change))
  }

  const marginLabels: Record<ReadingModeMargins, string> = {
    narrow: t('bible.readingMode.margins.narrow'),
    normal: t('bible.readingMode.margins.normal'),
    wide: t('bible.readingMode.margins.wide'),
  }
  const lineHeightLabels = {
    small: t('Petit'),
    normal: t('Normal'),
    large: t('Grand'),
  }

  return (
    <Sheet
      ref={modalRef}
      snapPoints={[0.6, 1]}
      backdrop={false}
      header={<SheetHeader title={t('bible.readingMode.settings')} />}
    >
      <SheetScrollView contentContainerStyle={{ paddingTop: 6, paddingBottom: insets.bottom + 16 }}>
        <Row label={t('Thème')}>
          <HStack className="items-center gap-[4px]">
            {(['light', 'dark', 'auto'] as const).map(scheme => (
              <TouchableBox
                key={scheme}
                className={
                  readerSettings.preferredColorScheme === scheme
                    ? 'w-[44px] h-[44px] items-center justify-center rounded-full border-2 border-primary'
                    : 'w-[44px] h-[44px] items-center justify-center rounded-full'
                }
                accessibilityRole="radio"
                accessibilityState={{ checked: readerSettings.preferredColorScheme === scheme }}
                accessibilityLabel={preferredColorSchemeToString[scheme]}
                onPress={() => dispatch(setSettingsPreferredColorScheme(scheme))}
              >
                <FeatherIcon
                  name={scheme === 'light' ? 'sun' : scheme === 'dark' ? 'moon' : 'sunrise'}
                  size={20}
                  color={readerSettings.preferredColorScheme === scheme ? 'primary' : 'default'}
                />
              </TouchableBox>
            ))}
          </HStack>
          <HStack className="items-center gap-[2px] flex-wrap">
            {(['default', 'sepia', 'nature', 'sunset'] as const).map(theme => (
              <TouchableBox
                key={theme}
                className="w-[40px] h-[40px] items-center justify-center"
                accessibilityRole="radio"
                accessibilityState={{ checked: readerSettings.preferredLightTheme === theme }}
                accessibilityLabel={`${preferredColorSchemeToString.light} : ${preferredLightThemeToString[theme]}`}
                onPress={() => dispatch(setSettingsPreferredLightTheme(theme))}
              >
                <Circle
                  isSelected={readerSettings.preferredLightTheme === theme}
                  size={24}
                  color={themeSwatches[theme]}
                />
              </TouchableBox>
            ))}
            <Box className="w-[12px]" />
            {(['dark', 'black', 'mauve', 'night'] as const).map(theme => (
              <TouchableBox
                key={theme}
                className="w-[40px] h-[40px] items-center justify-center"
                accessibilityRole="radio"
                accessibilityState={{ checked: readerSettings.preferredDarkTheme === theme }}
                accessibilityLabel={`${preferredColorSchemeToString.dark} : ${preferredDarkThemeToString[theme]}`}
                onPress={() => dispatch(setSettingsPreferredDarkTheme(theme))}
              >
                <Circle
                  isSelected={readerSettings.preferredDarkTheme === theme}
                  size={24}
                  color={themeSwatches[theme]}
                />
              </TouchableBox>
            ))}
          </HStack>
        </Row>

        <Row label={t('Taille du texte')}>
          <HStack className="items-center gap-[8px]">
            <TouchableBox
              className="flex-1 h-[44px] items-center justify-center rounded-[10px] border border-border"
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.decreaseTextSize')}
              disabled={reading.fontSizeScale <= READING_MODE_FONT_SIZE_MIN}
              onPress={() => set({ fontSizeScale: reading.fontSizeScale - 1 })}
            >
              <Text className="text-[15px]">A</Text>
            </TouchableBox>
            <Text className="w-[56px] text-center text-[13px] font-bold">
              {`${100 + reading.fontSizeScale * 10}%`}
            </Text>
            <TouchableBox
              className="flex-1 h-[44px] items-center justify-center rounded-[10px] border border-border"
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.increaseTextSize')}
              disabled={reading.fontSizeScale >= READING_MODE_FONT_SIZE_MAX}
              onPress={() => set({ fontSizeScale: reading.fontSizeScale + 1 })}
            >
              <Text className="text-[22px]">A</Text>
            </TouchableBox>
          </HStack>
        </Row>

        <Row label={t('Polices')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <HStack className="gap-[8px]">
              {fontOptions.map(font => {
                const selected = font === reading.fontFamily
                return (
                  <TouchableBox
                    key={font}
                    className={
                      selected
                        ? 'h-[56px] px-[14px] items-center justify-center rounded-[10px] border-2 border-primary'
                        : 'h-[56px] px-[14px] items-center justify-center rounded-[10px] border border-border'
                    }
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={font}
                    onPress={() => set({ fontFamily: font })}
                  >
                    <Text style={{ fontFamily: font, fontSize: 20 }}>Aa</Text>
                    <Text className="text-[11px] text-grey" numberOfLines={1}>
                      {font}
                    </Text>
                  </TouchableBox>
                )
              })}
            </HStack>
          </ScrollView>
        </Row>

        <Row label={t('Hauteur de ligne')}>
          <Choices
            value={reading.lineHeight}
            onChange={lineHeight => set({ lineHeight })}
            options={(['small', 'normal', 'large'] as const).map(value => ({
              value,
              label: lineHeightLabels[value],
              content: (
                <LineHeightIcon
                  isSelected={value === reading.lineHeight}
                  gap={value === 'small' ? 1 : value === 'normal' ? 2 : 4}
                />
              ),
            }))}
          />
        </Row>

        <Row label={t('Alignement du texte')}>
          <Choices
            value={reading.alignContent}
            onChange={alignContent => set({ alignContent })}
            options={(['left', 'justify'] as const).map(value => ({
              value,
              label: value === 'left' ? t('À gauche') : t('Justifié'),
              content: (
                <FeatherIcon
                  name={value === 'left' ? 'align-left' : 'align-justify'}
                  size={20}
                  color={value === reading.alignContent ? 'primary' : 'default'}
                />
              ),
            }))}
          />
        </Row>

        <Row label={t('bible.readingMode.marginsLabel')}>
          <Choices
            value={reading.margins}
            onChange={margins => set({ margins })}
            options={(['narrow', 'normal', 'wide'] as const).map(value => ({
              value,
              label: marginLabels[value],
              content: (
                <Text
                  className={value === reading.margins ? 'text-[13px] text-primary' : 'text-[13px]'}
                >
                  {marginLabels[value]}
                </Text>
              ),
            }))}
          />
        </Row>

        <HStack className="px-[20px] py-[10px] items-center">
          <Box className="flex-1 pr-[12px]">
            <Text>{t('bible.readingMode.zen')}</Text>
            <Text className="text-[12px] text-grey">{t('bible.readingMode.zenDescription')}</Text>
          </Box>
          <Switch value={reading.zen} onValueChange={zen => set({ zen })} />
        </HStack>
        <HStack className="px-[20px] py-[10px] items-center">
          <Text className="flex-1 pr-[12px]">{t('bible.readingMode.zenVerseNumbers')}</Text>
          <Switch
            value={reading.zenVerseNumbers}
            onValueChange={zenVerseNumbers => set({ zenVerseNumbers })}
          />
        </HStack>
      </SheetScrollView>
    </Sheet>
  )
}
