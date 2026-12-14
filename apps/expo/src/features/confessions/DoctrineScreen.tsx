import { useAtom } from 'jotai/react'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import Box, { TouchableBox, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { selectFontFamily } from '~redux/selectors/user'
import { resolveFontFamily } from '~themes/styleValues'
import { useTheme } from '~themes/ThemeProvider'
import ConfessionsPage from './components/ConfessionsPage'
import { Eyebrow, RowsCard, SectionTitle } from './components/Section'
import ShareRow, { SHARE_ROW_TEXT_INSET } from './components/ShareRow'
import TraditionChips from './components/TraditionChips'
import TraditionTags from './components/TraditionTags'
import { formatShare, positionOf, positionShare, rankPositions } from './confessionsLogic'
import { confessionsViewpointAtom, useConfessions } from './useConfessions'

/** One doctrine: what all hold, the positions by share, seen from a tradition if the reader wants. */
export default function DoctrineScreen({ id }: { id: string }) {
  const { t, i18n } = useTranslation()
  const router = useRouter()
  const content = useConfessions()
  const [viewpoint, setViewpoint] = useAtom(confessionsViewpointAtom)
  const { colors } = useTheme()
  const readingFont = resolveFontFamily(useSelector(selectFontFamily))
  const doctrine = content?.doctrines.find(item => item.id === id)
  if (!content || !doctrine) return null

  const tradition = content.traditions.find(item => item.id === viewpoint)
  const mine = viewpoint ? positionOf(doctrine, viewpoint) : -1
  const minePosition = mine >= 0 ? doctrine.positions[mine] : null
  const mineShare = minePosition ? positionShare(content, minePosition.weights) : null
  const companions = minePosition
    ? minePosition.traditions
        .filter(other => other !== viewpoint)
        .map(other => content.traditions.find(item => item.id === other)?.name ?? other)
    : []

  return (
    <ConfessionsPage title={doctrine.title}>
      <VStack className="gap-[6px] mx-[4px]">
        <Eyebrow>{content.groups[doctrine.group]}</Eyebrow>
        <Text className="text-[28px] leading-[36px]" style={{ fontFamily: readingFont }}>
          {doctrine.title}
        </Text>
        <Text className="text-[16px] leading-[23px] text-grey">{doctrine.question}</Text>
      </VStack>

      {doctrine.common ? (
        <Card className="mt-[18px] p-[16px] gap-[6px]">
          <Text className="text-[13px] font-semibold text-grey">{t('confessions.common')}</Text>
          <Text className="text-[15px] leading-[22px]">{doctrine.common}</Text>
        </Card>
      ) : null}

      {content.debates[doctrine.id] ? (
        <TouchableBox
          onPress={() =>
            router.push({ pathname: '/confessions-debate', params: { id: doctrine.id } })
          }
          accessibilityRole="link"
          accessibilityLabel={t('confessions.understand')}
          className="mt-[10px]"
        >
          <Card
            className="flex-row items-center px-[16px] py-[14px] gap-[12px]"
            style={{ backgroundColor: colors.primary }}
          >
            <Box
              className="w-[28px] h-[28px] rounded-full items-center justify-center"
              style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
            >
              <FeatherIcon name="book-open" size={14} color="white" />
            </Box>
            <Text className="flex-1 text-[16px] font-semibold text-white">
              {t('confessions.understand')}
            </Text>
            <FeatherIcon name="chevron-right" size={18} color="white" />
          </Card>
        </TouchableBox>
      ) : null}

      <SectionTitle>{t('confessions.viewFrom')}</SectionTitle>
      <TraditionChips
        value={viewpoint}
        onChange={setViewpoint}
        options={[
          { id: null, label: t('confessions.none') },
          ...content.traditions.map(item => ({ id: item.id, label: item.name })),
        ]}
      />

      {tradition ? (
        <Card className="mt-[14px] p-[16px] gap-[4px]">
          <Text className="text-[12px] font-medium uppercase tracking-[1.6px] text-grey">
            {t('confessions.positionOf', { name: tradition.name.toLowerCase() })}
          </Text>
          {minePosition ? (
            <>
              <Text className="text-[16px] leading-[22px] font-semibold">{minePosition.label}</Text>
              <Text className="text-[13px] leading-[18px] text-grey">
                {[
                  mineShare != null
                    ? t('confessions.ofChristians', {
                        share: formatShare(mineShare, i18n.language, minePosition.atLeast),
                      })
                    : null,
                  companions.length
                    ? t('confessions.withOthers', { names: companions.join(', ') })
                    : t('confessions.alone'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </>
          ) : (
            <Text className="text-[15px]">{t('confessions.noPosition')}</Text>
          )}
        </Card>
      ) : null}

      <SectionTitle>{t('confessions.positions')}</SectionTitle>
      <RowsCard inset={SHARE_ROW_TEXT_INSET}>
        {rankPositions(content, doctrine.positions).map(({ position, index, share }) => {
          const highlighted = !!viewpoint && position.traditions.includes(viewpoint)
          return (
            <ShareRow
              key={`${index}-${viewpoint ?? ''}`}
              share={share}
              atLeast={position.atLeast}
              title={position.label}
              subtitle={
                position.traditions.length === 1
                  ? content.traditions.find(item => item.id === position.traditions[0])?.name
                  : position.traditions.length
                    ? t('confessions.traditionsCount', { count: position.traditions.length })
                    : undefined
              }
              highlighted={highlighted}
              initiallyOpen={highlighted}
            >
              <VStack className="gap-[8px]">
                <TraditionTags
                  ids={position.traditions}
                  traditions={content.traditions}
                  highlighted={viewpoint}
                />
                {position.source ? (
                  <Text className="text-[13px] leading-[18px] text-grey">
                    {t('confessions.source', { source: position.source })}
                  </Text>
                ) : null}
              </VStack>
            </ShareRow>
          )
        })}
      </RowsCard>

      <Box className="h-[24px]" />
    </ConfessionsPage>
  )
}
