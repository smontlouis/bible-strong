import { useSetAtom } from 'jotai/react'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import Box, { HStack, TouchableBox, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { selectFontFamily } from '~redux/selectors/user'
import { colorWithOpacity } from '~themes/colorValues'
import { resolveFontFamily } from '~themes/styleValues'
import { useTheme } from '~themes/ThemeProvider'
import ConfessionsPage from './components/ConfessionsPage'
import Monogram from './components/Monogram'
import { Eyebrow, Note, RowsCard, SectionTitle } from './components/Section'
import ShareRow, { SHARE_ROW_TEXT_INSET } from './components/ShareRow'
import { proximity, traditionProfile, type TraditionPosition } from './confessionsLogic'
import { confessionsViewpointAtom, useConfessions } from './useConfessions'

/** One tradition: what it shares with most Christians, what sets it apart, who stands closest. */
export default function TraditionScreen({ id }: { id: string }) {
  const { t } = useTranslation()
  const router = useRouter()
  const { colors } = useTheme()
  const content = useConfessions()
  const setViewpoint = useSetAtom(confessionsViewpointAtom)
  const readingFont = resolveFontFamily(useSelector(selectFontFamily))
  const tradition = content?.traditions.find(item => item.id === id)
  if (!content || !tradition) return null

  const { all, shared, own } = traditionProfile(content, id)
  const closest = content.traditions
    .filter(other => other.id !== id)
    .map(other => ({ other, ...proximity(content.doctrines, id, other.id) }))
    .sort((a, b) => b.ratio - a.ratio)

  const openDoctrine = (doctrineId: string) => {
    setViewpoint(id)
    router.push({ pathname: '/confessions-doctrine', params: { id: doctrineId } })
  }
  const rows = (items: TraditionPosition[], withCompanions = false) => (
    <RowsCard inset={SHARE_ROW_TEXT_INSET}>
      {items.map(({ doctrine, position, share }) => (
        <ShareRow
          key={doctrine.id}
          share={share}
          atLeast={position.atLeast}
          title={doctrine.title}
          subtitle={
            withCompanions
              ? `${position.label} · ${t('confessions.withOthersCount', { count: position.traditions.length - 1 })}`
              : position.label
          }
          onPress={() => openDoctrine(doctrine.id)}
        />
      ))}
    </RowsCard>
  )

  return (
    <ConfessionsPage title={tradition.name}>
      <VStack className="gap-[10px] mx-[4px]">
        <Monogram letters={tradition.monogram} large />
        <Text className="text-[28px] leading-[36px]" style={{ fontFamily: readingFont }}>
          {tradition.name}
        </Text>
        <Text className="text-[16px] leading-[23px]">{tradition.description}</Text>
      </VStack>

      <VStack className="gap-[10px] mt-[18px]">
        <HStack className="gap-[10px]">
          <InfoTile
            icon="flag"
            label={t('confessions.origin')}
            value={tradition.origin.year}
            caption={tradition.origin.event}
          />
          <InfoTile
            icon="users"
            label={t('confessions.members')}
            value={tradition.members.value}
            caption={tradition.members.source}
          />
        </HStack>
        <HStack className="gap-[10px]">
          <InfoTile
            icon="book-open"
            label={t('confessions.reference')}
            value={tradition.reference}
          />
          <InfoTile
            icon="link"
            label={t('confessions.tileShared')}
            value={String(shared.length)}
            caption={t('confessions.tileSharedCaption')}
          />
        </HStack>
        <HStack className="gap-[10px]">
          <InfoTile
            icon="target"
            label={t('confessions.tileOwn')}
            value={String(own.length)}
            caption={t('confessions.tileOwnCaption')}
          />
          {tradition.about ? (
            <InfoTile
              icon="compass"
              label={t('confessions.aboutTileLabel')}
              value={t('confessions.about')}
              caption={t('confessions.aboutDetail')}
              onPress={() =>
                router.push({
                  pathname: '/confessions-tradition-about',
                  params: { id: tradition.id },
                })
              }
            />
          ) : (
            <Box className="flex-1" />
          )}
        </HStack>
      </VStack>

      <SectionTitle>{t('confessions.shared')}</SectionTitle>
      {shared.length ? rows(shared, true) : <Note>{t('confessions.noneShared')}</Note>}

      <SectionTitle>{t('confessions.distinct')}</SectionTitle>
      {own.length ? rows(own) : <Note>{t('confessions.noneDistinct')}</Note>}

      <SectionTitle>{t('confessions.closest')}</SectionTitle>
      <RowsCard>
        {closest.map(({ other, ratio }) => (
          <TouchableBox
            key={other.id}
            onPress={() =>
              router.push({
                pathname: '/confessions',
                params: { tab: 'compare', a: id, b: other.id },
              })
            }
            accessibilityLabel={`${other.name}, ${Math.round(ratio)} %`}
            className="flex-row items-center px-[16px] py-[11px] gap-[12px]"
          >
            <Text className="w-[128px] text-[15px] leading-[20px]" numberOfLines={2}>
              {other.name}
            </Text>
            <Box className="flex-1 h-[6px] rounded-full bg-opacity5 overflow-hidden">
              <Box
                className="h-full rounded-full"
                style={{
                  width: `${ratio}%`,
                  backgroundColor: colorWithOpacity(colors.primary, 0.7),
                }}
              />
            </Box>
            <Text
              className="w-[44px] text-right text-[13px] text-grey"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {t('confessions.percent', { value: Math.round(ratio) })}
            </Text>
            <FeatherIcon name="chevron-right" size={16} color="grey" />
          </TouchableBox>
        ))}
      </RowsCard>

      <SectionTitle>{t('confessions.allPositions')}</SectionTitle>
      {content.groups.map((group, index) => {
        const items = all.filter(({ doctrine }) => doctrine.group === index)
        if (!items.length) return null
        return (
          <Box key={group} className="mb-[14px]">
            <Box className="mb-[8px] mx-[4px]">
              <Eyebrow>{group}</Eyebrow>
            </Box>
            {rows(items)}
          </Box>
        )
      })}
      <Box className="h-[24px]" />
    </ConfessionsPage>
  )
}

/** A quick fact about the tradition: an icon, a small label, the value and where it comes from. */
function InfoTile({
  icon,
  label,
  value,
  caption,
  onPress,
}: {
  icon: 'flag' | 'users' | 'link' | 'target' | 'book-open' | 'compass'
  label: string
  value: string
  caption?: string
  /** Makes the tile a link, filled with the primary colour so it reads as the way in. */
  onPress?: () => void
}) {
  const { colors } = useTheme()
  const filled = !!onPress
  const body = (
    <Card
      className="flex-1 p-[14px] gap-[8px]"
      style={filled ? { backgroundColor: colors.primary } : undefined}
    >
      <HStack className="items-center gap-[8px]">
        <Box
          className="w-[28px] h-[28px] rounded-full items-center justify-center"
          style={{
            backgroundColor: filled
              ? 'rgba(255,255,255,0.2)'
              : colorWithOpacity(colors.primary, 0.12),
          }}
        >
          <FeatherIcon name={icon} size={14} color={filled ? 'white' : 'primary'} />
        </Box>
        <Text className={`flex-1 text-[13px] ${filled ? 'text-white' : 'text-grey'}`}>{label}</Text>
        {filled ? <FeatherIcon name="chevron-right" size={18} color="white" /> : null}
      </HStack>
      <VStack className="gap-[2px]">
        <Text
          className={`${value.length > 18 ? 'text-[15px] leading-[20px]' : 'text-[18px] leading-[24px]'} font-semibold ${filled ? 'text-white' : ''}`}
        >
          {value}
        </Text>
        {caption ? (
          <Text className={`text-[12px] leading-[16px] ${filled ? 'text-white/80' : 'text-grey'}`}>
            {caption}
          </Text>
        ) : null}
      </VStack>
    </Card>
  )
  if (!onPress) return <Box className="flex-1">{body}</Box>
  return (
    <TouchableBox
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={value}
      className="flex-1"
    >
      {body}
    </TouchableBox>
  )
}
