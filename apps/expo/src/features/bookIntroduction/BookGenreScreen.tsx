import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'

import books from '~assets/bible_versions/books-desc'
import Header from '~common/Header'
import Loading from '~common/Loading'
import Box, { TouchableBox, usePageBottomInset, VStack } from '~common/ui/Box'
import FormSheetScreen from '~common/ui/FormSheetScreen'
import { FeatherIcon } from '~common/ui/Icon'
import { ListSectionTitle } from '~common/ui/ListSection'
import Paragraph from '~common/ui/Paragraph'
import ScrollView from '~common/ui/ScrollView'
import { STUDY_CARD_INSET, StudyCardBody, StudyRowsCard } from '~common/ui/StudySection'
import Text from '~common/ui/Text'
import { buildPublicBiblePath } from '~features/bible/publicBibleRoutes'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { resourceFailureFromAccessError } from '~features/resources/resourceFailure'
import { versions } from '~helpers/bibleVersions'
import { IS_FORM_SHEET } from '~helpers/constants'
import { getDefaultBibleVersion } from '~helpers/languageUtils'
import useLanguage from '~helpers/useLanguage'
import { useCanGoBackInStack } from '~navigation/useCanGoBackInStack'
import { useBookIntroduction } from './useBookIntroduction'

const firstString = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

/** The Bible the introductions open in: the one named, if the app knows it, else the default. */
export const resolveBookGenreVersion = (version: string | undefined, language: 'fr' | 'en') =>
  version && versions[version] ? version : getDefaultBibleVersion(language)

/**
 * The page of a book's genre (« Lettre de Paul »), opened from its Book introduction (ADR-0121):
 * what such a book is, how to read it, the understandings where Christians disagree about it, and
 * the books of the genre, each opening its own introduction. It reads the genre the book's
 * introduction carries, from the installed copy or the Resource API.
 */
export default function BookGenreScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const params = useLocalSearchParams<{ book?: string; version?: string }>()
  const book = Number(firstString(params.book))
  const language = useLanguage() === 'fr' ? 'fr' : 'en'
  const version = resolveBookGenreVersion(firstString(params.version), language)
  const valid = Number.isInteger(book) && book >= 1 && book <= 66
  const query = useBookIntroduction(valid ? book : 1, language, valid)
  const hasBackButton = useCanGoBackInStack()
  const bottomInset = usePageBottomInset()
  const genre = query.data?.genre

  // A retry shows the page loading again, not the failure it answers.
  if (valid && (query.isPending || (query.isError && query.isFetching))) return <Loading />
  if (valid && query.isError) {
    const failure = resourceFailureFromAccessError(query.error)
    return (
      <ResourceUnavailableView
        title={t('bookGenre.unavailable')}
        failure={
          failure.recoveries.includes('retry')
            ? failure
            : { ...failure, recoveries: ['retry', ...failure.recoveries] }
        }
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (!genre) {
    return (
      <ResourceUnavailableView
        title={t('bookGenre.missing')}
        failure={{ cause: 'not-found', recoveries: [] }}
      />
    )
  }

  const openIntroduction = (number: number) => {
    const target = books[number - 1]
    if (!target) return
    router.push(
      buildPublicBiblePath({
        version,
        presentation: 'text',
        book: target,
        chapter: 1,
        bookIntro: true,
      }) as never
    )
  }

  return (
    // A form sheet has no container of its own: the box inside carries the ground there.
    <FormSheetScreen className="bg-canvas" isFormSheet={IS_FORM_SHEET}>
      <Box className="flex-[1] bg-canvas">
        <Header title={genre.name} hasBackButton={hasBackButton} />
        <ScrollView
          backgroundColor="canvas"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottomInset + 24 }}
        >
          <VStack className="gap-[22px] pt-[8px]">
            <Paragraph scale={-1}>{genre.lead}</Paragraph>

            <Box>
              <ListSectionTitle>{t('bookGenre.read')}</ListSectionTitle>
              <StudyRowsCard>
                {genre.read.map((advice, index) => (
                  <Box key={advice} className="flex-row gap-[12px] px-[16px] py-[12px]">
                    <Text className="text-link text-[15px] font-semibold w-[16px]">
                      {index + 1}
                    </Text>
                    <Text className="flex-[1] text-[15px] leading-[22px]">{advice}</Text>
                  </Box>
                ))}
              </StudyRowsCard>
            </Box>

            {genre.views && (
              <Box>
                <ListSectionTitle>{t('bookIntroduction.understandings')}</ListSectionTitle>
                <StudyRowsCard>
                  {genre.views.map(view => (
                    <StudyCardBody key={view.claim} className="gap-[4px]">
                      <Text className="text-[15px] font-semibold leading-[22px]">{view.claim}</Text>
                      <Text className="text-[14px] text-grey leading-[21px]">{view.grounds}</Text>
                    </StudyCardBody>
                  ))}
                </StudyRowsCard>
              </Box>
            )}

            <Box>
              <ListSectionTitle>
                {t(genre.books.length === 1 ? 'bookGenre.books_one' : 'bookGenre.books_other', {
                  count: genre.books.length,
                })}
              </ListSectionTitle>
              <StudyRowsCard inset={STUDY_CARD_INSET}>
                {genre.books.map(number => {
                  const isCurrent = number === book
                  return (
                    <TouchableBox
                      key={number}
                      className="flex-row items-center gap-[12px] px-[16px] py-[12px]"
                      onPress={() => openIntroduction(number)}
                      activeOpacity={0.6}
                      accessibilityRole="button"
                      accessibilityLabel={t(books[number - 1]!.Nom)}
                      accessibilityHint={t('bookGenre.openIntroduction')}
                    >
                      <Text
                        className={
                          isCurrent
                            ? 'flex-[1] text-[15px] text-link font-semibold'
                            : 'flex-[1] text-[15px]'
                        }
                      >
                        {t(books[number - 1]!.Nom)}
                      </Text>
                      <FeatherIcon name="info" size={17} color={isCurrent ? 'link' : 'grey'} />
                    </TouchableBox>
                  )
                })}
              </StudyRowsCard>
            </Box>
          </VStack>
        </ScrollView>
      </Box>
    </FormSheetScreen>
  )
}
