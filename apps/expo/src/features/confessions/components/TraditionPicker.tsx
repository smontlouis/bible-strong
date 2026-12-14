import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Sheet from '~common/ModalSheet'
import { SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box, { TouchableBox, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import { ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import type { Tradition } from '../types'
import Monogram from './Monogram'

/** The tile in front of « Aucune », where a tradition has its monogram. */
const NoneTile = () => {
  const { colors } = useTheme()
  return (
    <Box
      className="w-[30px] h-[30px] rounded-[8px] items-center justify-center"
      style={{ backgroundColor: colorWithOpacity(colors.primary, 0.12) }}
    >
      <FeatherIcon name="eye-off" size={14} color="primary" />
    </Box>
  )
}

/** One field that names the chosen tradition; a tap opens the full list in a sheet. */
const TraditionPicker = ({
  label,
  traditions,
  value,
  onChange,
  allowNone = false,
}: {
  label: string
  traditions: Tradition[]
  value: string | null
  onChange: (id: string | null) => void
  /** Offer « Aucune » first, and a cross on the field that clears the choice. */
  allowNone?: boolean
}) => {
  const { t } = useTranslation()
  const sheet = useRef<SheetRef>(null)
  const chosen = traditions.find(tradition => tradition.id === value)
  const choose = (id: string | null) => {
    onChange(id)
    sheet.current?.dismiss()
  }
  const options: { id: string | null; name: string; monogram?: string }[] = [
    ...(allowNone ? [{ id: null, name: t('confessions.none') }] : []),
    ...traditions.map(tradition => ({
      id: tradition.id,
      name: tradition.name,
      monogram: tradition.monogram,
    })),
  ]

  return (
    <>
      <Card className="flex-row items-center pr-[10px]">
        <TouchableBox
          onPress={() => sheet.current?.present()}
          accessibilityRole="button"
          accessibilityLabel={`${label} : ${chosen?.name ?? t('confessions.none')}`}
          className="flex-1 flex-row items-center pl-[14px] pr-[6px] py-[12px] gap-[12px]"
        >
          {chosen ? <Monogram letters={chosen.monogram} /> : <NoneTile />}
          <VStack className="flex-1">
            <Text className="text-[12px] text-grey">{label}</Text>
            <Text className="text-[16px] font-semibold" numberOfLines={1}>
              {chosen?.name ?? t('confessions.none')}
            </Text>
          </VStack>
          <FeatherIcon name="chevron-down" size={18} color="grey" />
        </TouchableBox>
        {allowNone && chosen ? (
          <TouchableBox
            onPress={() => onChange(null)}
            accessibilityRole="button"
            accessibilityLabel={t('confessions.clearViewpoint')}
            className="w-[32px] h-[32px] rounded-full items-center justify-center bg-opacity5"
          >
            <FeatherIcon name="x" size={15} color="grey" />
          </TouchableBox>
        ) : null}
      </Card>
      <Sheet
        ref={sheet}
        // A short list sizes the sheet to its rows; the full list can grow to the top.
        snapPoints={options.length > 6 ? [0.7, 1] : ['auto']}
        header={<SheetHeader title={t('confessions.chooseTradition')} />}
      >
        <SheetScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
          {options.map((option, index) => {
            const selected = option.id === value
            return (
              <Box key={option.id ?? 'none'}>
                {index > 0 && <ListSeparator />}
                <TouchableBox
                  onPress={() => choose(option.id)}
                  accessibilityRole="button"
                  accessibilityLabel={option.name}
                  accessibilityState={{ selected }}
                  className="flex-row items-center gap-[12px] py-[10px]"
                >
                  {option.monogram ? <Monogram letters={option.monogram} /> : <NoneTile />}
                  <Text className="flex-1 text-[16px] font-semibold">{option.name}</Text>
                  {selected && <FeatherIcon name="check" size={18} color="primary" />}
                </TouchableBox>
              </Box>
            )
          })}
        </SheetScrollView>
      </Sheet>
    </>
  )
}

export default TraditionPicker
