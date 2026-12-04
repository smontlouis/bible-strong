import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import Header from '~common/Header'
import Box, { HStack, VStack, usePageBottomInset } from '~common/ui/Box'
import Card from '~common/ui/Card'
import FormSheetScreen from '~common/ui/FormSheetScreen'
import ListSection, { ListSectionTitle } from '~common/ui/ListSection'
import ScrollView from '~common/ui/ScrollView'
import SegmentedControl from '~common/ui/SegmentedControl'
import Text from '~common/ui/Text'
import useLanguage from '~helpers/useLanguage'
import { useCanGoBackInStack } from '~navigation/useCanGoBackInStack'
import { colorWithOpacity, resolveThemeColor } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import {
  MORPHOLOGY_LEGEND,
  MORPHOLOGY_LEGEND_LANGUAGES,
  decodeMorphologyCode,
  getMorphologyLegendLanguage,
  pickMorphologyLabel,
  type DecodedMorphologyCode,
  type MorphologyLegendLanguage,
} from './morphologyLegend'

/** The letters of a code, set as a mark in its card: radius 4 on the page's ground. */
const CodeKey = ({ value, highlighted = false }: { value: string; highlighted?: boolean }) => {
  const theme = useTheme()
  return (
    <Box
      className="min-w-[28px] h-[24px] px-[6px] rounded-[4px] bg-canvas items-center justify-center"
      style={
        highlighted
          ? { backgroundColor: colorWithOpacity(resolveThemeColor(theme, 'primary'), 0.16) }
          : undefined
      }
    >
      <Text className={highlighted ? 'text-[13px] font-bold text-link' : 'text-[13px] font-bold'}>
        {value}
      </Text>
    </Box>
  )
}

/** A code taken apart: each group of letters over what it stands for. */
const DecodedCode = ({ decoded }: { decoded: DecodedMorphologyCode }) => {
  const { t } = useTranslation()
  const language = useLanguage()
  return (
    <VStack className="px-[14px] py-[12px] gap-[10px]">
      <Text className="text-[17px] font-bold">{decoded.code}</Text>
      <HStack className="flex-wrap gap-x-[10px] gap-y-[10px]">
        {decoded.segments.map((segment, index) => (
          <VStack key={`${segment.sectionId}-${index}`} className="items-start gap-[4px]">
            <CodeKey value={segment.text} highlighted />
            <Text className="text-[12px] text-grey">
              {pickMorphologyLabel(segment.label, language)}
            </Text>
          </VStack>
        ))}
      </HStack>
      {decoded.unknown.length > 0 && (
        <Text className="text-[12px] text-grey">
          {t('morphologyLegend.unknownLetters', { letters: decoded.unknown.join(', ') })}
        </Text>
      )}
    </VStack>
  )
}

type Props = {
  /** The codes of a tapped word: they are taken apart at the top and marked in the tables. */
  codes?: string[]
  isFormSheet?: boolean
}

/**
 * The legend of the morphology codes of Hebrew, Aramaic and Greek: what each letter of a code
 * stands for, one table per language.
 */
const MorphologyLegendScreen = ({ codes = [], isFormSheet = false }: Props) => {
  const { t } = useTranslation()
  const language = useLanguage()
  const canGoBack = useCanGoBackInStack()
  const bottomInset = usePageBottomInset()
  const decodedCodes = codes
    .map(code => decodeMorphologyCode(code))
    .filter((decoded): decoded is DecodedMorphologyCode => Boolean(decoded))
  const [tableLanguage, setTableLanguage] = useState<MorphologyLegendLanguage>(
    () => getMorphologyLegendLanguage(codes) ?? 'hebrew'
  )
  const table = MORPHOLOGY_LEGEND[tableLanguage]
  const tappedInTable = decodedCodes.filter(decoded => decoded.language === tableLanguage)
  const marked = new Set(
    tappedInTable.flatMap(decoded =>
      decoded.segments.map(segment => `${segment.sectionId}:${segment.key}`)
    )
  )
  // A tapped word of this language, taken apart above, already serves as the example.
  const example = tappedInTable.length ? undefined : decodeMorphologyCode(table.example)

  return (
    <FormSheetScreen isFormSheet={isFormSheet} className="bg-canvas">
      <Header hasBackButton={isFormSheet ? canGoBack : true} title={t('morphologyLegend.title')} />
      <ScrollView
        backgroundColor="canvas"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 20 + bottomInset }}
      >
        {decodedCodes.length > 0 && (
          <ListSection title={t('morphologyLegend.tappedWord')}>
            {decodedCodes.map(decoded => (
              <DecodedCode key={decoded.code} decoded={decoded} />
            ))}
          </ListSection>
        )}
        <Box className="mx-[20px] mb-[22px]">
          <SegmentedControl
            options={MORPHOLOGY_LEGEND_LANGUAGES.map(value => ({
              value,
              label: pickMorphologyLabel(MORPHOLOGY_LEGEND[value].title, language),
            }))}
            value={tableLanguage}
            onChange={setTableLanguage}
          />
        </Box>
        <Box className="mx-[20px] mb-[22px]">
          <ListSectionTitle>{t('morphologyLegend.howToRead')}</ListSectionTitle>
          <Card>
            <Text className={example ? 'text-[14px] px-[14px] pt-[12px]' : 'text-[14px] p-[14px]'}>
              {pickMorphologyLabel(table.shape, language)}
            </Text>
            {example ? <DecodedCode decoded={example} /> : null}
          </Card>
        </Box>
        {table.sections.map(section => (
          <ListSection
            key={section.id}
            title={pickMorphologyLabel(section.title, language)}
            footer={section.note ? pickMorphologyLabel(section.note, language) : undefined}
            separatorInset={14 + 28 + 12}
          >
            {section.entries.map(entry => {
              const isMarked = marked.has(`${section.id}:${entry.key}`)
              return (
                <HStack
                  key={entry.key}
                  className="min-h-[44px] px-[14px] py-[8px] items-center gap-[12px]"
                  accessible
                  accessibilityLabel={`${entry.key} : ${pickMorphologyLabel(entry.label, language)}`}
                  accessibilityState={{ selected: isMarked }}
                >
                  <CodeKey value={entry.key} highlighted={isMarked} />
                  <VStack className="flex-[1]">
                    <Text className={isMarked ? 'text-[15px] font-bold' : 'text-[15px]'}>
                      {pickMorphologyLabel(entry.label, language)}
                    </Text>
                    {entry.note ? (
                      <Text className="text-[13px] text-grey mt-[2px]">
                        {pickMorphologyLabel(entry.note, language)}
                      </Text>
                    ) : null}
                  </VStack>
                </HStack>
              )
            })}
          </ListSection>
        ))}
        <Text className="text-[12px] text-grey mx-[24px]">{t('morphologyLegend.source')}</Text>
      </ScrollView>
    </FormSheetScreen>
  )
}

export default MorphologyLegendScreen
