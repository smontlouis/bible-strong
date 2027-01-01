import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SectionList, useWindowDimensions } from 'react-native'
import Header from '~common/Header'
import Box, { SafeAreaBox, usePageBottomInset } from '~common/ui/Box'
import { usePageEndRoom } from '~features/app-switcher/usePageEndRoom'
import { ListSectionTitle } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import {
  getLocalizedBookName,
  getPassageMediaVideos,
  type PassageMediaVideo,
} from '~features/bible/passageMedia'
import useLanguage from '~helpers/useLanguage'
import PassageMediaLibraryCard from './PassageMediaLibraryCard'
import { PASSAGE_MEDIA_PLAYER_PATH } from './routes'
import { getBookSections, getShelfVideos, isLibraryShelfId } from './videoLibrary'

type Section = { title?: string; data: PassageMediaVideo[] }

/**
 * Every video of one shelf (« Thèmes », « Études de mots »…) or of one book, as a continuous list.
 * A book's videos come in sections: overview, chapter by chapter, themes and words, reading guides.
 */
const PassageMediaListScreen = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const language = useLanguage()
  const { shelf, book: bookParam } = useLocalSearchParams<{ shelf?: string; book?: string }>()
  const { width: windowWidth } = useWindowDimensions()
  const bottomInset = usePageBottomInset()
  const endRoom = usePageEndRoom(48)
  const contentWidth = Math.min(windowWidth, 760)
  const thumbnailWidth = Math.min(176, Math.max(128, (contentWidth - 40) * 0.38))

  const videos = getPassageMediaVideos(language)
  const book = Number(bookParam)
  const isBook = Number.isInteger(book) && book > 0
  const title = isBook
    ? getLocalizedBookName(book, language)
    : isLibraryShelfId(shelf)
      ? t(`passageMediaLibrary.categories.${shelf}`)
      : t('passageMediaLibrary.title')
  const sections: Section[] = isBook
    ? getBookSections(videos, book).map(section => ({
        title: t(`passageMediaLibrary.bookSections.${section.id}`),
        data: section.videos,
      }))
    : isLibraryShelfId(shelf)
      ? [{ data: getShelfVideos(videos, shelf) }]
      : []
  const isSeries = !isBook && shelf === 'how-to-read'

  const playVideo = (video: PassageMediaVideo) =>
    router.push({ pathname: PASSAGE_MEDIA_PLAYER_PATH, params: { workId: video.workId } })

  return (
    <SafeAreaBox className="overflow-hidden border-continuous bg-reverse">
      <Header hasBackButton background title={title} />
      <SectionList
        sections={sections}
        keyExtractor={item => item.editionId}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          width: '100%',
          maxWidth: contentWidth,
          alignSelf: 'center',
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: endRoom + bottomInset,
        }}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Box className="bg-reverse pt-[18px] pb-[4px]">
              <ListSectionTitle className="ml-[0px]">{section.title}</ListSectionTitle>
            </Box>
          ) : (
            <Box className="pt-[12px]" />
          )
        }
        renderItem={({ item, index }) => (
          <PassageMediaLibraryCard
            item={item}
            eyebrow={isSeries ? t('passageMediaLibrary.episode', { number: index + 1 }) : undefined}
            showReference={!isSeries}
            thumbnailWidth={thumbnailWidth}
            onPress={() => playVideo(item)}
          />
        )}
        ListEmptyComponent={
          <Box className="py-[60px] items-center justify-center">
            <Text className="text-grey text-center">{t('passageMediaLibrary.empty')}</Text>
          </Box>
        }
      />
    </SafeAreaBox>
  )
}

export default PassageMediaListScreen
