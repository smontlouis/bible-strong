import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box, { HStack, VStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { personalContentIcons } from '~common/personalContent'
import Text from '~common/ui/Text'
import { bookAbbreviation } from '~features/journey/bookAbbreviations'
import SearchTypeIcon from '~features/search/shared/SearchTypeIcon'
import { getBook } from '~helpers/bibleBookCatalog'
import verseToReference from '~helpers/verseToReference'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { getBiblePart, getBiblePartColors } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors, type UniverseItem } from '~themes/universeColors'
import { HistoryEntryIcon, HistoryEntryLink, useHistoryEntryText } from './HistoryEntry'
import type { DayEntry } from './historyDays'

/** The least height of a row, the text at its normal size. */
export const DAY_ENTRY_HEIGHT = 48

/** Whether an entry wears the name of its book: a chapter gone through, not only opened. */
const wearsBook = (entry: DayEntry) => entry.kind === 'chapter' && entry.reading !== 'opened'

const UNIVERSES = {
  strong: 'strong',
  word: 'dictionary',
  nave: 'nave',
  study: 'study',
  note: 'notes',
  plan: 'plan',
  meditation: 'plan',
  timeline: 'timeline',
  commentary: 'commentary',
  'commentary-resource': 'commentary',
} as const satisfies Record<Extract<DayEntry, { kind: 'visit' }>['item']['type'], UniverseItem>

const universeOf = (entry: DayEntry): UniverseItem => {
  switch (entry.kind) {
    case 'chapter':
      return 'bible'
    case 'highlight':
      return 'highlights'
    case 'done':
      return 'plan'
    case 'visit':
      return UNIVERSES[entry.item.type]
  }
}

/** The colour an entry shows behind another. */
export const useDayEntryColor = () => {
  const theme = useTheme()
  return (entry: DayEntry): string =>
    entry.kind === 'chapter' && wearsBook(entry)
      ? getBiblePartColors(getBiblePart(Number(entry.item.book)), theme).accent
      : resolveUniverseColors(theme.colors, universeOf(entry)).foreground
}

/**
 * The tile of an entry: a chapter wears the name of its book in the colours of its part of the
 * Bible, the rest its icon. Opaque on `ground`, so that one tile can lie over another.
 */
export const DayEntryTile = ({
  entry,
  size,
  ground,
}: {
  entry: DayEntry
  size: number
  ground: string
}) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const iconSize = Math.round(size * 0.55)
  if (entry.kind === 'chapter' && wearsBook(entry)) {
    const book = Number(entry.item.book)
    const colors = getBiblePartColors(getBiblePart(book), theme)
    // The short names stop at the 66 books.
    const name =
      book <= 66 ? bookAbbreviation(book, i18n.language) : t(getBook(book)?.Nom ?? '').slice(0, 3)
    return (
      <Box
        className="items-center justify-center rounded-[8px] border-continuous overflow-hidden"
        style={{ width: size, height: size, backgroundColor: colors.glow }}
      >
        <Text
          className="font-bold"
          style={{ color: colors.ink, fontSize: name.length > 3 ? 10 : name.length > 2 ? 12 : 14 }}
          numberOfLines={1}
          allowFontScaling={false}
        >
          {name}
        </Text>
      </Box>
    )
  }
  const { foreground, background } = resolveUniverseColors(theme.colors, universeOf(entry))
  const isMeditation =
    entry.kind === 'done'
      ? entry.what === 'meditation'
      : entry.kind === 'visit' && entry.item.type === 'meditation'
  const icon: ReactNode =
    entry.kind === 'highlight' ? (
      <FeatherIcon name={personalContentIcons.highlights} size={iconSize} color={foreground} />
    ) : isMeditation ? (
      // The plans' calendar would say nothing on a calendar.
      <FeatherIcon name="sun" size={iconSize} color={foreground} />
    ) : entry.kind === 'done' ? (
      <SearchTypeIcon type="plan" size={iconSize} />
    ) : (
      <HistoryEntryIcon item={entry.item} size={iconSize} bare />
    )
  return (
    <Box
      className="rounded-[8px] border-continuous overflow-hidden"
      style={{ width: size, height: size, backgroundColor: ground }}
    >
      <Box className="flex-1 items-center justify-center" style={{ backgroundColor: background }}>
        {icon}
      </Box>
    </Box>
  )
}

const Row = ({
  entry,
  title,
  subtitle,
  time,
  ground,
}: {
  entry: DayEntry
  title: string
  subtitle: string
  time?: string
  ground: string
}) => (
  <HStack className="px-[16px] items-center gap-[12px]" style={{ minHeight: DAY_ENTRY_HEIGHT }}>
    <DayEntryTile entry={entry} size={30} ground={ground} />
    <VStack className="flex-1 min-w-0 gap-[1px]">
      <Text className="text-[15px] leading-[20px] font-semibold" numberOfLines={1}>
        {title}
      </Text>
      <Text className="text-[12px] leading-[16px] text-grey" numberOfLines={1}>
        {subtitle}
      </Text>
    </VStack>
    {!!time && <Text className="text-[12px] text-grey">{time}</Text>}
  </HStack>
)

type DayEntryRowProps = { entry: DayEntry; time?: string; ground: string }

const ItemRow = ({
  entry,
  ...props
}: Omit<DayEntryRowProps, 'entry'> & {
  entry: Extract<DayEntry, { kind: 'chapter' | 'visit' }>
}) => {
  const { t } = useTranslation()
  const { title, subtitle } = useHistoryEntryText(entry.item)
  const kind =
    entry.kind === 'chapter'
      ? t(`history.day.${entry.reading}`)
      : entry.item.type === 'note'
        ? t('history.kinds.note')
        : entry.item.type === 'meditation'
          ? t('history.kinds.meditation')
          : undefined
  // A chapter says how it was gone through; the version only matters once it opens.
  const detail =
    entry.kind === 'chapter' || !kind || subtitle === kind
      ? (kind ?? subtitle)
      : `${kind} · ${subtitle}`
  return (
    <HistoryEntryLink item={entry.item} accessibilityLabel={`${title}, ${detail}`}>
      <Row {...props} entry={entry} title={title} subtitle={detail} />
    </HistoryEntryLink>
  )
}

const HighlightRow = ({
  entry,
  ...props
}: Omit<DayEntryRowProps, 'entry'> & { entry: Extract<DayEntry, { kind: 'highlight' }> }) => {
  const { t } = useTranslation()
  const defaultVersion = useDefaultBibleVersion()
  const title = verseToReference([...entry.verseKeys])
  const [book, chapter, verse] = entry.verseKeys[0].split('-').map(Number)
  return (
    <Link
      route="BibleView"
      params={{
        contextDisplayMode: 'fullChapter',
        book: getBook(book) || getBook(1)!,
        chapter,
        verse,
        version: entry.version ?? defaultVersion,
      }}
      accessibilityLabel={`${title}, ${t('history.day.highlight')}`}
    >
      <Row {...props} entry={entry} title={title} subtitle={t('history.day.highlight')} />
    </Link>
  )
}

/** One thing done on a day; touching it opens it again. */
export const DayEntryRow = ({ entry, ...props }: DayEntryRowProps) => {
  const { t } = useTranslation()
  if (entry.kind === 'highlight') return <HighlightRow {...props} entry={entry} />
  if (entry.kind === 'done')
    return (
      <Row
        {...props}
        entry={entry}
        title={t(`history.kinds.${entry.what}`)}
        subtitle={t('history.day.done')}
      />
    )
  return <ItemRow {...props} entry={entry} />
}
