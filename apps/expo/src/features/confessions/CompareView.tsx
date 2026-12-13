import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Box, { HStack, TouchableBox, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { RowsCard, SectionTitle } from './components/Section'
import TraditionChips from './components/TraditionChips'
import { positionOf, proximity } from './confessionsLogic'
import type { ConfessionsContent } from './types'

type Filter = 'all' | 'same' | 'different'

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
  const ids = content.traditions.map(tradition => tradition.id)
  const [a, setA] = useState(initialA && ids.includes(initialA) ? initialA : ids[0])
  const [b, setB] = useState(initialB && ids.includes(initialB) ? initialB : ids[1])
  const [filter, setFilter] = useState<Filter>('all')
  const name = (id: string) => content.traditions.find(tradition => tradition.id === id)?.name ?? id
  const options = content.traditions.map(tradition => ({ id: tradition.id, label: tradition.name }))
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
  return (
    <Box>
      <SectionTitle>{t('confessions.firstTradition')}</SectionTitle>
      <TraditionChips options={options} value={a} onChange={id => id && setA(id)} />
      <SectionTitle>{t('confessions.secondTradition')}</SectionTitle>
      <TraditionChips options={options} value={b} onChange={id => id && setB(id)} />
      <Card className="mt-[20px] p-[16px] items-center gap-[2px]">
        <Text className="text-[22px] font-semibold">
          {t('confessions.compareScore', { same: score.same, compared: score.compared })}
        </Text>
        <Text className="text-[13px] text-grey text-center">
          {t('confessions.compareScoreDetail', { a: name(a), b: name(b) })}
        </Text>
      </Card>
      <Box className="mt-[14px]">
        <TraditionChips
          wrap
          options={filters}
          value={filter}
          onChange={id => setFilter((id as Filter) ?? 'all')}
        />
      </Box>
      <Box className="mt-[12px]">
        <RowsCard inset={48}>
          {shown.map(row => (
            <TouchableBox
              key={row.doctrine.id}
              onPress={() =>
                router.push({ pathname: '/confessions-doctrine', params: { id: row.doctrine.id } })
              }
              accessibilityLabel={`${row.doctrine.title}, ${row.same ? t('confessions.agree') : t('confessions.disagree')}`}
              className="flex-row px-[14px] py-[12px] gap-[12px]"
            >
              <Box
                className="w-[22px] h-[22px] rounded-full items-center justify-center mt-[1px]"
                style={{
                  backgroundColor: colorWithOpacity(row.same ? colors.success : colors.grey, 0.15),
                }}
              >
                <FeatherIcon
                  name={row.same ? 'check' : 'x'}
                  size={13}
                  color={row.same ? 'success' : 'grey'}
                />
              </Box>
              <VStack className="flex-1 gap-[4px]">
                <HStack className="items-center">
                  <Text className="flex-1 text-[15px] font-semibold">{row.doctrine.title}</Text>
                  <FeatherIcon name="chevron-right" size={16} color="grey" />
                </HStack>
                {row.same ? (
                  <Text className="text-[13px] leading-[18px] text-grey">{row.left}</Text>
                ) : (
                  <>
                    <Text className="text-[13px] leading-[18px] text-grey">
                      <Text className="text-[13px] font-semibold">
                        {t('confessions.holder', { name: name(a) })}
                      </Text>
                      {row.left}
                    </Text>
                    <Text className="text-[13px] leading-[18px] text-grey">
                      <Text className="text-[13px] font-semibold">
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
    </Box>
  )
}

export default CompareView
