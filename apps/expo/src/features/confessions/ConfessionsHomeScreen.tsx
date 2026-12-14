import { useLocalSearchParams, useRouter } from 'expo-router'
import { Image } from 'expo-image'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import Link from '~common/Link'
import Sheet from '~common/ModalSheet'
import SearchInput from '~common/SearchInput'
import { SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box, { HStack, TouchableBox, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import SegmentedControl from '~common/ui/SegmentedControl'
import { radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { selectFontFamily } from '~redux/selectors/user'
import { resolveFontFamily } from '~themes/styleValues'
import CompareView from './CompareView'
import ConfessionsPage from './components/ConfessionsPage'
import Monogram from './components/Monogram'
import { Note, RowsCard, SectionTitle } from './components/Section'
import { ShareMeter } from './components/ShareRow'
import { doctrineMatches, matchesQuery, rankPositions } from './confessionsLogic'
import { useConfessions } from './useConfessions'

type Tab = 'doctrines' | 'traditions' | 'compare'

/** The illustration atop « Pourquoi cette page ? » stops growing on a wide screen. */
const WHY_IMAGE_MAX_WIDTH = 520

/** The section's home: the doctrines by group, the traditions, and two traditions compared. */
export default function ConfessionsHomeScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const params = useLocalSearchParams<{ tab?: Tab; a?: string; b?: string }>()
  const content = useConfessions()
  const [tab, setTab] = useState<Tab>(params.tab ?? 'doctrines')
  const [query, setQuery] = useState('')
  const whySheet = useRef<SheetRef>(null)
  const readingFont = resolveFontFamily(useSelector(selectFontFamily))
  if (!content) return null

  const doctrines = (
    <>
      {content.groups.map((group, index) => {
        const items = content.doctrines.filter(
          doctrine => doctrine.group === index && doctrineMatches(doctrine, query)
        )
        if (!items.length) return null
        return (
          <Box key={group}>
            <SectionTitle>{group}</SectionTitle>
            <RowsCard>
              {items.map(doctrine => (
                <TouchableBox
                  key={doctrine.id}
                  onPress={() =>
                    router.push({ pathname: '/confessions-doctrine', params: { id: doctrine.id } })
                  }
                  accessibilityLabel={doctrine.title}
                  className="flex-row items-center px-[16px] py-[12px] gap-[12px]"
                >
                  <VStack className="flex-1">
                    <Text className="text-[16px]">{doctrine.title}</Text>
                    <Text className="text-[13px] text-grey">
                      {t('confessions.positionsCount', { count: doctrine.positions.length })}
                    </Text>
                    <ShareMeter
                      shares={rankPositions(content, doctrine.positions)
                        .map(({ share }) => share ?? 0)
                        .filter(share => share > 0)}
                    />
                  </VStack>
                  <FeatherIcon name="chevron-right" size={18} color="grey" />
                </TouchableBox>
              ))}
            </RowsCard>
          </Box>
        )
      })}
      {!content.doctrines.some(doctrine => doctrineMatches(doctrine, query)) ? (
        <Note>{t('confessions.noDoctrine')}</Note>
      ) : null}
    </>
  )

  const shownTraditions = content.traditions.filter(tradition =>
    matchesQuery(tradition.name, query)
  )
  // Two by two; a lone last card keeps half the width.
  const traditionRows = shownTraditions.flatMap((tradition, index) =>
    index % 2 ? [] : [shownTraditions.slice(index, index + 2)]
  )
  const traditions = (
    <VStack className="gap-[10px] mt-[16px]">
      {traditionRows.map(row => (
        <HStack key={row[0].id} className="gap-[10px]">
          {row.map(tradition => (
            <TouchableBox
              key={tradition.id}
              onPress={() =>
                router.push({ pathname: '/confessions-tradition', params: { id: tradition.id } })
              }
              accessibilityLabel={tradition.name}
              className="flex-1"
            >
              <Card className="flex-1 p-[14px] gap-[10px]">
                <Monogram letters={tradition.monogram} />
                <VStack className="gap-[2px]">
                  <Text className="text-[16px] font-semibold">{tradition.name}</Text>
                  <Text className="text-[13px] text-grey">
                    {tradition.origin.year} · {tradition.members.value}
                  </Text>
                </VStack>
              </Card>
            </TouchableBox>
          ))}
          {row.length === 1 ? <Box className="flex-1" /> : null}
        </HStack>
      ))}
    </VStack>
  )

  return (
    <ConfessionsPage
      title={t('confessions.title')}
      rightComponent={
        <Link
          onPress={() => whySheet.current?.present()}
          accessibilityLabel={t('confessions.whyTitle')}
          className="items-center justify-center h-[54px] w-[54px]"
        >
          <FeatherIcon name="info" size={20} />
        </Link>
      }
    >
      {tab !== 'compare' ? (
        <SearchInput
          value={query}
          onChangeText={setQuery}
          onDelete={() => setQuery('')}
          placeholder={
            tab === 'traditions'
              ? t('confessions.searchTradition')
              : t('confessions.searchDoctrine')
          }
        />
      ) : null}
      <Box className="mt-[8px]">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'doctrines', label: t('confessions.doctrines') },
            { value: 'traditions', label: t('confessions.traditions') },
            { value: 'compare', label: t('confessions.compare') },
          ]}
        />
      </Box>
      {tab === 'doctrines' ? doctrines : null}
      {tab === 'traditions' ? traditions : null}
      {tab === 'compare' ? (
        <CompareView content={content} initialA={params.a} initialB={params.b} />
      ) : null}
      <Sheet
        ref={whySheet}
        snapPoints={[0.7, 1]}
        header={<SheetHeader title={t('confessions.whyTitle')} />}
      >
        <SheetScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
          <Image
            source={require('~assets/images/home/explore/confessions.webp')}
            contentFit="cover"
            contentPosition={{ left: '50%', top: '40%' }}
            accessible={false}
            style={{
              width: '100%',
              maxWidth: WHY_IMAGE_MAX_WIDTH,
              aspectRatio: 3 / 2,
              alignSelf: 'center',
              borderRadius: radii.card,
              marginBottom: 20,
            }}
          />
          <VStack className="gap-[14px]">
            {t('confessions.whyText')
              .split('\n\n')
              .map((paragraph, index) => (
                <Text
                  key={index}
                  className="text-[17px] leading-[28px]"
                  style={{ fontFamily: readingFont }}
                >
                  {paragraph}
                </Text>
              ))}
          </VStack>
        </SheetScrollView>
      </Sheet>
    </ConfessionsPage>
  )
}
