import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Sheet from '~common/ModalSheet'
import { SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box, { HStack, TouchableBox, VStack } from '~common/ui/Box'
import { ListSeparator } from '~common/ui/ListSection'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import Monogram from './components/Monogram'
import { RowsCard } from './components/Section'
import TraditionChips from './components/TraditionChips'
import { positionOf, proximity } from './confessionsLogic'
import type { ConfessionsContent, Tradition } from './types'

type Filter = 'all' | 'same' | 'different'
type Side = 'a' | 'b'

/** One side of the comparison: the tradition's monogram and name; a tap opens the list. */
const Pick = ({ tradition, onPress }: { tradition?: Tradition; onPress: () => void }) => {
  const { t } = useTranslation()
  return (
    <TouchableBox
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tradition?.name ?? ''}, ${t('confessions.change')}`}
      className="flex-1 items-center gap-[6px] rounded-[16px] bg-surface p-[12px]"
    >
      <Monogram letters={tradition?.monogram ?? ''} large />
      <Text className="text-[14px] font-semibold text-center" numberOfLines={1}>
        {tradition?.name}
      </Text>
      <Text className="text-[12px] text-grey">{t('confessions.change')}</Text>
    </TouchableBox>
  )
}

/** Two traditions side by side: on how many doctrines they agree, and where they part. */
const CompareView = ({
  content,
  initialA,
  initialB,
}: {
  content: ConfessionsContent
  initialA?: string
  initialB?: string
}) => {
  const { t } = useTranslation()
  const router = useRouter()
  const { colors } = useTheme()
  const sheet = useRef<SheetRef>(null)
  const ids = content.traditions.map(tradition => tradition.id)
  const [a, setA] = useState(initialA && ids.includes(initialA) ? initialA : ids[0])
  const [b, setB] = useState(initialB && ids.includes(initialB) ? initialB : ids[1])
  const [picking, setPicking] = useState<Side>('a')
  const [filter, setFilter] = useState<Filter>('all')
  const traditionOf = (id: string) => content.traditions.find(tradition => tradition.id === id)
  const name = (id: string) => traditionOf(id)?.name ?? id
  const score = proximity(content.doctrines, a, b)
  const rows = content.doctrines.flatMap(doctrine => {
    const x = positionOf(doctrine, a)
    const y = positionOf(doctrine, b)
    if (x < 0 || y < 0) return []
    return [
      {
        doctrine,
        same: x === y,
        left: doctrine.positions[x].label,
        right: doctrine.positions[y].label,
      },
    ]
  })
  const shown = rows.filter(row => filter === 'all' || (filter === 'same' ? row.same : !row.same))
  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: t('confessions.compareAll', { count: rows.length }) },
    { id: 'same', label: t('confessions.compareSame', { count: score.same }) },
    {
      id: 'different',
      label: t('confessions.compareDifferent', { count: rows.length - score.same }),
    },
  ]
  const open = (side: Side) => {
    setPicking(side)
    sheet.current?.present()
  }
  const choose = (id: string) => {
    if (picking === 'a') setA(id)
    else setB(id)
    setFilter('all')
    sheet.current?.dismiss()
  }
  const current = picking === 'a' ? a : b
  return (
    <Box>
      <HStack className="mt-[16px] items-center gap-[8px]">
        <Pick tradition={traditionOf(a)} onPress={() => open('a')} />
        <TouchableBox
          onPress={() => {
            setA(b)
            setB(a)
          }}
          accessibilityRole="button"
          accessibilityLabel={t('confessions.swap')}
          className="w-[36px] h-[36px] rounded-full items-center justify-center bg-opacity5"
        >
          <FeatherIcon name="repeat" size={15} color="grey" />
        </TouchableBox>
        <Pick tradition={traditionOf(b)} onPress={() => open('b')} />
      </HStack>
      <VStack className="items-center mt-[20px] mb-[10px]">
        <Text className="text-[44px] leading-[52px] font-semibold tracking-[-0.9px]">
          {t('confessions.compareScore', { same: score.same, compared: score.compared })}
        </Text>
        <Text className="text-[14px] text-grey text-center">
          {t('confessions.compareScoreDetail')}
        </Text>
      </VStack>
      <HStack className="justify-center">
        <TraditionChips
          wrap
          options={filters}
          value={filter}
          onChange={id => setFilter((id as Filter) ?? 'all')}
        />
      </HStack>
      <Box className="mt-[12px]">
        <RowsCard inset={46}>
          {shown.map(row => (
            <TouchableBox
              key={row.doctrine.id}
              onPress={() =>
                router.push({ pathname: '/confessions-doctrine', params: { id: row.doctrine.id } })
              }
              accessibilityLabel={`${row.doctrine.title}, ${row.same ? t('confessions.agree') : t('confessions.disagree')}`}
              className="px-[16px] py-[12px]"
            >
              <HStack className="items-center gap-[8px]">
                <Box
                  className="w-[22px] h-[22px] rounded-full items-center justify-center"
                  style={{
                    backgroundColor: row.same
                      ? colorWithOpacity(colors.primary, 0.14)
                      : colorWithOpacity(colors.default, 0.07),
                  }}
                >
                  {row.same ? (
                    <FeatherIcon name="check" size={14} color="primary" />
                  ) : (
                    <Text className="text-[14px] leading-[16px] font-semibold text-grey">≠</Text>
                  )}
                </Box>
                <Text className="flex-1 text-[15px] font-semibold">{row.doctrine.title}</Text>
                <FeatherIcon name="chevron-right" size={16} color="grey" />
              </HStack>
              <VStack className="ml-[30px] mt-[6px] gap-[4px]">
                {row.same ? (
                  <Text className="text-[14px] leading-[20px] text-grey">{row.left}</Text>
                ) : (
                  <>
                    <Text className="text-[14px] leading-[20px] text-grey">
                      <Text className="text-[14px] font-semibold">
                        {t('confessions.holder', { name: name(a) })}
                      </Text>
                      {row.left}
                    </Text>
                    <Text className="text-[14px] leading-[20px] text-grey">
                      <Text className="text-[14px] font-semibold">
                        {t('confessions.holder', { name: name(b) })}
                      </Text>
                      {row.right}
                    </Text>
                  </>
                )}
              </VStack>
            </TouchableBox>
          ))}
        </RowsCard>
      </Box>
      <Sheet
        ref={sheet}
        snapPoints={[0.7, 1]}
        header={<SheetHeader title={t('confessions.chooseTradition')} />}
      >
        <SheetScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
          {content.traditions.map((tradition, index) => (
            <Box key={tradition.id}>
              {index > 0 && <ListSeparator />}
              <TouchableBox
                onPress={() => choose(tradition.id)}
                accessibilityRole="button"
                accessibilityLabel={tradition.name}
                accessibilityState={{ selected: tradition.id === current }}
                className="flex-row items-center gap-[12px] py-[10px]"
              >
                <Monogram letters={tradition.monogram} />
                <Text className="flex-1 text-[16px] font-semibold">{tradition.name}</Text>
                {tradition.id === current && <FeatherIcon name="check" size={18} color="primary" />}
              </TouchableBox>
            </Box>
          ))}
        </SheetScrollView>
      </Sheet>
    </Box>
  )
}

export default CompareView
