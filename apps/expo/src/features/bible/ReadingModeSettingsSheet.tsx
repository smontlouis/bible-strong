import type { ReactNode, RefObject } from 'react'
import { ScrollView } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch, useSelector } from 'react-redux'
import { LineHeightIcon } from '~common/LineHeightIcon'
import { Sheet, SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box, { HStack, TouchableBox, VStack } from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import SegmentedControl from '~common/ui/SegmentedControl'
import SheetWell, { useSheetWellColor } from '~common/ui/SheetWell'
import Switch from '~common/ui/Switch'
import Text from '~common/ui/Text'
import getTheme from '~themes/index'
import type { RootState } from '~redux/modules/reducer'
import {
  setReadingModeSettings,
  setSettingsPreferredColorScheme,
  setSettingsPreferredDarkTheme,
  setSettingsPreferredLightTheme,
  type ReadingModeMargins,
} from '~redux/modules/user'
import { useParamsModalLabels } from './BibleParamsModal'
import { fontOptions } from './BibleFontList'
import {
  READING_MODE_FONT_SIZE_MAX,
  READING_MODE_FONT_SIZE_MIN,
  resolveReadingModeSettings,
} from './readingModeSettings'

const LIGHT_THEMES = ['default', 'sepia', 'nature', 'sunset'] as const
const DARK_THEMES = ['dark', 'black', 'mauve', 'night'] as const

/** The room each margin leaves on either side of the page icon's lines. */
const MARGIN_ICON_INSETS: Record<ReadingModeMargins, number> = { narrow: 2.5, normal: 5, wide: 8 }

const SectionTitle = ({ children }: { children: string }) => (
  <Text className="text-[13px] text-grey px-[4px] pt-[16px] pb-[8px]">{children}</Text>
)

/** A hairline between two rows of a well, starting where their text starts. */
const WellSeparator = () => <Box className="h-[0.5px] ml-[14px] bg-separator" />

/** A row of a well: its name on the left, its control on the right. */
const WellRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <HStack className="min-h-[52px] px-[14px] py-[8px] items-center gap-[12px]">
    <Text className="flex-1 text-[15px]" numberOfLines={1}>
      {label}
    </Text>
    {children}
  </HStack>
)

/** A choice between a few icons, on the track of the shared segmented control. */
const IconSegments = <Value extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: Value; label: string; icon: (selected: boolean) => ReactNode }[]
  value: Value
  onChange: (value: Value) => void
}) => (
  <HStack className="overflow-hidden border-continuous bg-opacity5 rounded-full p-[3px] gap-[2px]">
    {options.map(option => {
      const selected = option.value === value
      return (
        <TouchableBox
          key={option.value}
          className={twMerge(
            'overflow-hidden border-continuous w-[52px] h-[32px] items-center justify-center rounded-full',
            selected && 'bg-surface-raised'
          )}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected }}
          accessibilityLabel={option.label}
          activeOpacity={0.7}
          onPress={() => onChange(option.value)}
        >
          {option.icon(selected)}
        </TouchableBox>
      )
    })}
  </HStack>
)

/** A page whose lines leave the margin's room on either side. */
const MarginIcon = ({ margins, selected }: { margins: ReadingModeMargins; selected: boolean }) => (
  <VStack
    className={twMerge(
      'w-[22px] h-[24px] rounded-[4px] border-[1.5px] justify-center gap-[3px]',
      selected ? 'border-primary' : 'border-grey'
    )}
    style={{ paddingHorizontal: MARGIN_ICON_INSETS[margins] - 1.5 }}
  >
    {[0, 1, 2].map(line => (
      <Box
        key={line}
        className={twMerge('h-[1.5px] rounded-full', selected ? 'bg-primary' : 'bg-grey')}
      />
    ))}
  </VStack>
)

/** A theme drawn in its own colours: its page, and « Aa » in its ink. */
const ThemeTile = ({
  theme,
  label,
  selected,
  onPress,
}: {
  theme: (typeof LIGHT_THEMES)[number] | (typeof DARK_THEMES)[number]
  label: string
  selected: boolean
  onPress: () => void
}) => {
  const colors = getTheme[theme].colors
  return (
    <TouchableBox
      className="flex-1 items-center gap-[6px]"
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
    >
      <Box
        className={twMerge(
          'overflow-hidden border-continuous w-full h-[52px] items-center justify-center rounded-[12px]',
          selected ? 'border-2 border-primary' : 'border border-separator'
        )}
        style={{ backgroundColor: colors.reverse }}
      >
        <Text className="text-[20px]" style={{ color: colors.default }}>
          Aa
        </Text>
      </Box>
      <Text
        className={twMerge('text-[11px]', selected ? 'text-link' : 'text-grey')}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableBox>
  )
}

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
  const wellColor = useSheetWellColor()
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
  const scheme = readerSettings.preferredColorScheme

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
      // As tall as what it holds: nothing to scroll on a tablet.
      snapPoints={['auto']}
      backdrop={false}
      header={<SheetHeader title={t('bible.readingMode.settings')} />}
    >
      <SheetScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 4,
          paddingBottom: insets.bottom + 20,
        }}
      >
        <HStack className="items-center gap-[12px]">
          <HStack
            className="overflow-hidden border-continuous flex-1 h-[38px] items-center rounded-full"
            style={{ backgroundColor: wellColor }}
          >
            <TouchableBox
              className="flex-1 h-full items-center justify-center"
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.decreaseTextSize')}
              disabled={reading.fontSizeScale <= READING_MODE_FONT_SIZE_MIN}
              onPress={() => set({ fontSizeScale: reading.fontSizeScale - 1 })}
            >
              <Text
                className={twMerge(
                  'text-[14px]',
                  reading.fontSizeScale <= READING_MODE_FONT_SIZE_MIN && 'text-grey'
                )}
              >
                A
              </Text>
            </TouchableBox>
            <Text className="w-[52px] text-center text-[13px] font-semibold">
              {`${100 + reading.fontSizeScale * 10} %`}
            </Text>
            <TouchableBox
              className="flex-1 h-full items-center justify-center"
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.increaseTextSize')}
              disabled={reading.fontSizeScale >= READING_MODE_FONT_SIZE_MAX}
              onPress={() => set({ fontSizeScale: reading.fontSizeScale + 1 })}
            >
              <Text
                className={twMerge(
                  'text-[20px]',
                  reading.fontSizeScale >= READING_MODE_FONT_SIZE_MAX && 'text-grey'
                )}
              >
                A
              </Text>
            </TouchableBox>
          </HStack>
          <Box className="flex-1">
            <SegmentedControl
              value={scheme}
              onChange={value => dispatch(setSettingsPreferredColorScheme(value))}
              options={(['light', 'dark', 'auto'] as const).map(value => ({
                value,
                label: preferredColorSchemeToString[value],
              }))}
            />
          </Box>
        </HStack>

        <SectionTitle>{t('Thème')}</SectionTitle>
        <VStack className="gap-[12px]">
          {scheme !== 'dark' && (
            <HStack className="gap-[10px]">
              {LIGHT_THEMES.map(theme => (
                <ThemeTile
                  key={theme}
                  theme={theme}
                  label={preferredLightThemeToString[theme]}
                  selected={readerSettings.preferredLightTheme === theme}
                  onPress={() => dispatch(setSettingsPreferredLightTheme(theme))}
                />
              ))}
            </HStack>
          )}
          {scheme !== 'light' && (
            <HStack className="gap-[10px]">
              {DARK_THEMES.map(theme => (
                <ThemeTile
                  key={theme}
                  theme={theme}
                  label={preferredDarkThemeToString[theme]}
                  selected={readerSettings.preferredDarkTheme === theme}
                  onPress={() => dispatch(setSettingsPreferredDarkTheme(theme))}
                />
              ))}
            </HStack>
          )}
        </VStack>

        <SectionTitle>{t('Polices')}</SectionTitle>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -16 }}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {fontOptions.map(font => {
            const selected = font === reading.fontFamily
            return (
              <TouchableBox
                key={font}
                className={twMerge(
                  'overflow-hidden border-continuous w-[92px] h-[64px] px-[6px] items-center justify-center rounded-[12px]',
                  selected && 'border-2 border-primary'
                )}
                style={{ backgroundColor: wellColor }}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={font}
                onPress={() => set({ fontFamily: font })}
              >
                <Text style={{ fontFamily: font, fontSize: 22 }}>Aa</Text>
                <Text
                  className={twMerge('text-[11px]', selected ? 'text-link' : 'text-grey')}
                  numberOfLines={1}
                >
                  {font}
                </Text>
              </TouchableBox>
            )
          })}
        </ScrollView>

        <SectionTitle>{t('bible.readingMode.layout')}</SectionTitle>
        <SheetWell>
          <WellRow label={t('Hauteur de ligne')}>
            <IconSegments
              value={reading.lineHeight}
              onChange={lineHeight => set({ lineHeight })}
              options={(['small', 'normal', 'large'] as const).map(value => ({
                value,
                label: lineHeightLabels[value],
                icon: selected => (
                  <Box className="w-[18px] items-center overflow-hidden">
                    <LineHeightIcon
                      isSelected={selected}
                      gap={value === 'small' ? 1 : value === 'normal' ? 2.5 : 4}
                    />
                  </Box>
                ),
              }))}
            />
          </WellRow>
          <WellSeparator />
          <WellRow label={t('Alignement du texte')}>
            <IconSegments
              value={reading.alignContent}
              onChange={alignContent => set({ alignContent })}
              options={(['left', 'justify'] as const).map(value => ({
                value,
                label: value === 'left' ? t('À gauche') : t('Justifié'),
                icon: selected => (
                  <FeatherIcon
                    name={value === 'left' ? 'align-left' : 'align-justify'}
                    size={18}
                    color={selected ? 'primary' : 'grey'}
                  />
                ),
              }))}
            />
          </WellRow>
          <WellSeparator />
          <WellRow label={t('bible.readingMode.marginsLabel')}>
            <IconSegments
              value={reading.margins}
              onChange={margins => set({ margins })}
              options={(['narrow', 'normal', 'wide'] as const).map(value => ({
                value,
                label: marginLabels[value],
                icon: selected => <MarginIcon margins={value} selected={selected} />,
              }))}
            />
          </WellRow>
        </SheetWell>

        <SheetWell className="mt-[20px]">
          <HStack className="px-[14px] py-[12px] items-center gap-[12px]">
            <Box className="flex-1">
              <Text className="text-[15px]">{t('bible.readingMode.zen')}</Text>
              <Text className="text-[12px] text-grey">{t('bible.readingMode.zenDescription')}</Text>
            </Box>
            <Switch value={reading.zen} onValueChange={zen => set({ zen })} />
          </HStack>
          {reading.zen && (
            <>
              <WellSeparator />
              <HStack className="min-h-[52px] px-[14px] py-[8px] items-center gap-[12px]">
                <Text className="flex-1 text-[15px]">{t('bible.readingMode.zenVerseNumbers')}</Text>
                <Switch
                  value={reading.zenVerseNumbers}
                  onValueChange={zenVerseNumbers => set({ zenVerseNumbers })}
                />
              </HStack>
            </>
          )}
        </SheetWell>
      </SheetScrollView>
    </Sheet>
  )
}
