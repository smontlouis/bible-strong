import { useState } from 'react'
import { resolveFontFamily, titleFontStyle } from '~themes/styleValues'
import { useTheme as useStylingTheme } from '~themes/ThemeProvider'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { ScrollView, useWindowDimensions } from 'react-native'
import BibleProjectIcon from '~common/BibleProjectIcon'
import Header from '~common/Header'
import HorizontalControlScrollView from '~common/HorizontalControlScrollView'
import Link from '~common/Link'
import Box, { HStack, SafeAreaBox, TouchableBox, usePageBottomInset, VStack } from '~common/ui/Box'
import { usePageEndRoom } from '~features/app-switcher/usePageEndRoom'
import ListSection, { ListRow, ListSectionTitle } from '~common/ui/ListSection'
import SegmentedControl from '~common/ui/SegmentedControl'
import Text from '~common/ui/Text'
import {
  getLocalizedBookName,
  getPassageMediaVideos,
  type PassageMediaVideo,
} from '~features/bible/passageMedia'
import { useComputedPlanItems } from '~features/plans/plan.hooks'
import useLanguage from '~helpers/useLanguage'
import { VideoThumbnail, videoMeta } from './PassageMediaLibraryCard'
import { PASSAGE_MEDIA_LIST_PATH, PASSAGE_MEDIA_PLAYER_PATH } from './routes'
import { getBookVideoCounts, getLibraryShelves, type LibraryShelf } from './videoLibrary'

const GUTTER = 20
const TILE_WIDTH = 220
/** Books 1 to 39 are the Old Testament in Bible Strong's numbering. */
const LAST_OLD_TESTAMENT_BOOK = 39

/**
 * « Vidéos BibleProject »: every BibleProject video of the app's language. « Comment lire la
 * Bible ? » first, then a way in by book, then a shelf per kind of video.
 */
const PassageMediaLibraryScreen = () => {
  const stylingTheme = useStylingTheme()
  const { t } = useTranslation()
  const router = useRouter()
  const language = useLanguage()
  const { width: windowWidth } = useWindowDimensions()
  const bottomInset = usePageBottomInset()
  const endRoom = usePageEndRoom(48)
  const plans = useComputedPlanItems()
  const [testament, setTestament] = useState<'old' | 'new'>('old')

  const videos = getPassageMediaVideos(language)
  const shelves = getLibraryShelves(videos)
  const bookCounts = getBookVideoCounts(videos)
  const books = [...bookCounts.keys()]
    .filter(book =>
      testament === 'old' ? book <= LAST_OLD_TESTAMENT_BOOK : book > LAST_OLD_TESTAMENT_BOOK
    )
    .sort((left, right) => left - right)
  const contentWidth = Math.min(windowWidth, 760)
  const bibleProjectPlan = plans.find(
    plan => plan.id === (language === 'fr' ? 'bible-project-plan' : 'bible-project-plan-en')
  )

  const playVideo = (video: PassageMediaVideo) =>
    router.push({ pathname: PASSAGE_MEDIA_PLAYER_PATH, params: { workId: video.workId } })
  const openShelf = (shelf: LibraryShelf) =>
    router.push({ pathname: PASSAGE_MEDIA_LIST_PATH, params: { shelf: shelf.id } })
  const openBook = (book: number) =>
    router.push({ pathname: PASSAGE_MEDIA_LIST_PATH, params: { book: String(book) } })

  const renderShelf = (shelf: LibraryShelf) => {
    const title = t(`passageMediaLibrary.categories.${shelf.id}`)
    return (
      <VStack key={shelf.id} className="mb-[26px]">
        <HStack className="items-center justify-between" style={{ paddingHorizontal: GUTTER }}>
          <ListSectionTitle className="mb-[0px] ml-[0px] shrink">
            {`${title} · ${shelf.videos.length}`}
          </ListSectionTitle>
          <Link
            onPress={() => openShelf(shelf)}
            accessibilityRole="button"
            accessibilityLabel={`${t('Tout voir')} · ${title}`}
            className="py-[8px]"
          >
            <Text className="text-link text-[13px] font-bold">{t('Tout voir')}</Text>
          </Link>
        </HStack>
        <HorizontalControlScrollView
          horizontal
          accessibilityLabel={title}
          showsHorizontalScrollIndicator={false}
          style={{ overflow: 'visible' }}
          contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12, paddingTop: 4 }}
        >
          {shelf.videos.map(video => (
            <TouchableBox
              key={video.editionId}
              accessibilityRole="button"
              accessibilityLabel={video.title}
              activeOpacity={0.82}
              onPress={() => playVideo(video)}
              style={{ width: TILE_WIDTH }}
              className="gap-[6px]"
            >
              <VideoThumbnail item={video} />
              <Text
                className="text-[15px] leading-[19px]"
                numberOfLines={2}
                style={titleFontStyle(stylingTheme)}
              >
                {video.title}
              </Text>
              <Text className="text-grey text-[12px] leading-[16px]" numberOfLines={1}>
                {videoMeta(video, shelf.id !== 'how-to-read')}
              </Text>
            </TouchableBox>
          ))}
        </HorizontalControlScrollView>
      </VStack>
    )
  }

  const howToRead = shelves.find(shelf => shelf.id === 'how-to-read')
  const otherShelves = shelves.filter(shelf => shelf.id !== 'how-to-read')

  return (
    <SafeAreaBox className="overflow-hidden border-continuous bg-canvas">
      <Header hasBackButton title={t('passageMediaLibrary.title')} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          width: '100%',
          maxWidth: contentWidth,
          alignSelf: 'center',
          paddingTop: 24,
          paddingBottom: endRoom + bottomInset,
        }}
      >
        <VStack className="mb-[26px] gap-[5px]" style={{ paddingHorizontal: GUTTER }}>
          <Text className="text-[25px] leading-[31px]" style={titleFontStyle(stylingTheme)}>
            {t('passageMediaLibrary.heading')}
          </Text>
          <Text
            className="text-grey text-[15px] leading-[21px]"
            style={{ fontFamily: resolveFontFamily(stylingTheme.fontFamily.text) }}
          >
            {videos.length
              ? t('passageMediaLibrary.subtitleCount', { count: videos.length })
              : t('passageMediaLibrary.empty')}
          </Text>
        </VStack>

        {howToRead ? renderShelf(howToRead) : null}

        {bookCounts.size ? (
          <VStack className="mb-[26px] gap-[12px]" style={{ paddingHorizontal: GUTTER }}>
            <ListSectionTitle className="mb-[0px] ml-[0px]">
              {t('passageMediaLibrary.byBook')}
            </ListSectionTitle>
            <SegmentedControl
              options={[
                { value: 'old', label: t('Ancien Testament') },
                { value: 'new', label: t('Nouveau Testament') },
              ]}
              value={testament}
              onChange={setTestament}
            />
            <HStack className="flex-wrap gap-[8px]">
              {books.map(book => {
                const name = getLocalizedBookName(book, language)
                return (
                  <TouchableBox
                    key={book}
                    accessibilityRole="button"
                    accessibilityLabel={name}
                    accessibilityHint={t('passageMediaLibrary.videoCount', {
                      count: bookCounts.get(book),
                    })}
                    activeOpacity={0.7}
                    onPress={() => openBook(book)}
                    className="rounded-full bg-surface px-[14px] py-[8px]"
                  >
                    <Text className="text-[14px]">{name}</Text>
                  </TouchableBox>
                )
              })}
            </HStack>
          </VStack>
        ) : null}

        {otherShelves.map(renderShelf)}

        {bibleProjectPlan ? (
          <ListSection className="mt-[4px]">
            <ListRow
              label={t('home.learning.bibleProjectPlan')}
              description={t('passageMediaLibrary.planHint')}
              icon={<BibleProjectIcon width={18} height={18} />}
              route="Plan"
              params={{ planId: bibleProjectPlan.id, plan: bibleProjectPlan }}
            />
          </ListSection>
        ) : null}

        <Box style={{ paddingHorizontal: GUTTER }}>
          <Text className="text-grey text-[12px] leading-[16px]">
            {t('passageMediaLibrary.subtitle')}
          </Text>
        </Box>
      </ScrollView>
    </SafeAreaBox>
  )
}

export default PassageMediaLibraryScreen
