import format from 'date-fns/format'
import { Image } from 'expo-image'
import { useSetAtom } from 'jotai/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FlatList } from 'react-native'
import Header from '~common/Header'
import Box, { HStack, TouchableBox, usePageBottomInset } from '~common/ui/Box'
import Card from '~common/ui/Card'
import Container from '~common/ui/Container'
import Text from '~common/ui/Text'
import { getDateLocale } from '~helpers/languageUtils'
import useLanguage from '~helpers/useLanguage'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { newsExcerpt, newsText, newsTitle } from './newsLogic'
import { openNewsMessageAtom } from './newsStore'
import type { NewsEntry } from './newsTypes'
import NewsMarkdown from './NewsMarkdown'
import { useMarkNewsSeen, useNews, useUnseenNews } from './useNews'

type Filter = 'all' | NewsEntry['kind']
type Row =
  | { type: 'month'; key: string; label: string }
  | { type: 'entry'; key: string; entry: NewsEntry }

const NewPill = () => {
  const { t } = useTranslation()
  const { colors } = useTheme()
  return (
    <Box
      className="rounded-full px-[8px] py-[2px]"
      style={{ backgroundColor: colorWithOpacity(colors.success, 0.15) }}
    >
      <Text className="text-success text-[11px] font-bold">{t('news.new')}</Text>
    </Box>
  )
}

/** The page « Nouveautés »: every message and every version, newest first. */
export default function NewsScreen() {
  const { t } = useTranslation()
  const lang = useLanguage()
  const locale = getDateLocale(lang)
  const bottomInset = usePageBottomInset()
  const entries = useNews()
  const unseen = useUnseenNews()
  const markSeen = useMarkNewsSeen()
  const openMessage = useSetAtom(openNewsMessageAtom)
  const [filter, setFilter] = useState<Filter>('all')
  // What was new when the page opened keeps its mark while the reader is on it.
  const [fresh] = useState(() => new Set(unseen.map(entry => entry.id)))

  useEffect(() => {
    markSeen(entries)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries.length])

  const latestMessage = entries.find(entry => entry.kind === 'message')
  const rows: Row[] = []
  let month = ''
  for (const entry of entries) {
    if (filter !== 'all' && entry.kind !== filter) continue
    const label = format(entry.publishedAt, 'MMMM yyyy', { locale })
    if (label !== month) {
      month = label
      rows.push({ type: 'month', key: `month-${label}`, label })
    }
    rows.push({ type: 'entry', key: entry.id, entry })
  }

  const renderEntry = (entry: NewsEntry) => {
    const date = format(entry.publishedAt, 'd MMMM', { locale })
    const title = newsTitle(entry, lang, t('news.version', { version: entry.version }))
    if (entry.kind === 'message') {
      const large = entry === latestMessage
      return (
        <TouchableBox
          onPress={() => openMessage(entry.id)}
          accessibilityRole="button"
          accessibilityLabel={`${t('news.message')}, ${title}`}
        >
          <Card>
            {large && entry.cover ? (
              <Image
                source={{ uri: entry.cover }}
                contentFit="cover"
                style={{ width: '100%', aspectRatio: 2.4 }}
                accessibilityIgnoresInvertColors
              />
            ) : null}
            <Box className="px-[16px] py-[14px] gap-[4px]">
              <HStack className="items-center gap-[8px]">
                <Text className="text-quint text-[12px] font-bold">{t('news.message')}</Text>
                <Text className="text-grey text-[12px] flex-1">{date}</Text>
                {fresh.has(entry.id) ? <NewPill /> : null}
              </HStack>
              <Text className="text-[17px] font-bold leading-[22px]">{title}</Text>
              <Text className="text-grey text-[14px] leading-[20px]" numberOfLines={large ? 3 : 2}>
                {newsExcerpt(newsText(entry.body, lang))}
              </Text>
            </Box>
          </Card>
        </TouchableBox>
      )
    }
    return (
      <Card className="px-[16px] pt-[14px] pb-[6px]">
        <HStack className="items-center gap-[8px] mb-[6px]">
          <Text className="text-[16px] font-bold flex-shrink" numberOfLines={2}>
            {title}
          </Text>
          <Text className="text-grey text-[13px] flex-1">{date}</Text>
          {fresh.has(entry.id) ? <NewPill /> : null}
        </HStack>
        <Box className="pb-[8px]">
          <NewsMarkdown markdown={newsText(entry.body, lang)} />
        </Box>
      </Card>
    )
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: t('news.all') },
    { id: 'message', label: t('news.messages') },
    { id: 'update', label: t('news.updates') },
  ]

  return (
    <Container className="bg-canvas">
      <Header hasBackButton title={t('news.title')} />
      <FlatList
        data={rows}
        keyExtractor={row => row.key}
        initialNumToRender={8}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: bottomInset + 24,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
        }}
        ListHeaderComponent={
          <HStack className="gap-[8px] pb-[4px]" accessibilityRole="tablist">
            {filters.map(item => {
              const selected = item.id === filter
              return (
                <TouchableBox
                  key={item.id}
                  onPress={() => setFilter(item.id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  className={
                    selected
                      ? 'rounded-full px-[14px] py-[7px] bg-primary'
                      : 'rounded-full px-[14px] py-[7px] bg-surface'
                  }
                >
                  <Text className={selected ? 'text-[14px] text-white font-bold' : 'text-[14px]'}>
                    {item.label}
                  </Text>
                </TouchableBox>
              )
            })}
          </HStack>
        }
        ListEmptyComponent={
          <Text className="text-grey text-center mt-[40px]">{t('news.empty')}</Text>
        }
        renderItem={({ item }) =>
          item.type === 'month' ? (
            <Text className="text-grey text-[13px] mt-[20px] mb-[8px] ml-[4px] capitalize">
              {item.label}
            </Text>
          ) : (
            <Box className="mb-[10px]">{renderEntry(item.entry)}</Box>
          )
        }
      />
    </Container>
  )
}
