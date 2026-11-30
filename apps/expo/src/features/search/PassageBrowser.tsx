import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { Keyboard } from 'react-native'
import Border from '~common/ui/Border'
import Box, { TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { FeatherIcon } from '~common/ui/Icon'
import { getBookIntroductionSearchItem } from '~features/bookIntroduction/bookIntroductionSearch'
import { useBookIntroductionsAvailable } from '~features/bookIntroduction/useBookIntroductionsAvailable'
import { usePassageBrowser, type PassageBrowserProps } from './usePassageBrowser'

export default function PassageBrowser({
  version,
  onSelect,
  requireVerse = false,
  onNavigate,
}: PassageBrowserProps & { onNavigate: () => void }) {
  const { t } = useTranslation()
  const {
    books,
    book,
    chapters,
    verses,
    selectedChapter,
    setSelectedChapter,
    setSelectedBook,
    chapterResult,
  } = usePassageBrowser(version)
  const bookIntroductionsAvailable = useBookIntroductionsAvailable()

  if (!book) {
    return (
      <Box>
        {books.map((item, index) => (
          <Fragment key={item.Numero}>
            {index > 0 && <Border className="ml-[20px]" />}
            <TouchableBox
              className="flex-row items-center justify-between px-5 py-4"
              accessibilityRole="button"
              onPress={() => {
                Keyboard.dismiss()
                setSelectedBook(item.Numero)
                onNavigate()
              }}
            >
              <Text>{t(item.Nom)}</Text>
              <FeatherIcon name="chevron-right" size={18} />
            </TouchableBox>
          </Fragment>
        ))}
      </Box>
    )
  }

  return (
    <Box>
      <TouchableBox
        className="flex-row items-center gap-3 px-5 py-4"
        accessibilityRole="button"
        accessibilityLabel={t(selectedChapter ? 'Chapitres' : 'Livres')}
        onPress={() => {
          if (selectedChapter) setSelectedChapter(null)
          else setSelectedBook(null)
          onNavigate()
        }}
      >
        <FeatherIcon name="arrow-left" size={20} />
        <Text className="font-bold">
          {t(book.Nom)}
          {selectedChapter ? ` ${selectedChapter}` : ''}
        </Text>
      </TouchableBox>
      <Box className="flex-row flex-wrap gap-2 px-5 pb-8">
        {/* The Book introduction, before chapter 1: the standard « info » sign (ADR-0121). */}
        {bookIntroductionsAvailable && !selectedChapter && !requireVerse && book.Numero <= 66 && (
          <TouchableBox
            className="h-12 w-12 items-center justify-center rounded-[8px] bg-opacity5"
            accessibilityRole="button"
            accessibilityLabel={`${t(book.Nom)}, ${t('bookIntroduction.title')}`}
            onPress={() => onSelect(getBookIntroductionSearchItem(book, version, t))}
          >
            <FeatherIcon name="info" size={20} />
          </TouchableBox>
        )}
        {(selectedChapter ? verses : chapters).map(number => (
          <TouchableBox
            key={number}
            className="h-12 w-12 items-center justify-center rounded-[8px] bg-opacity5"
            accessibilityRole="button"
            accessibilityLabel={`${t(book.Nom)}${selectedChapter ? ` ${selectedChapter}, ${t('Verset')}` : `, ${t('Chapitre')}`} ${number}`}
            onPress={() => {
              if (selectedChapter) onSelect(chapterResult(selectedChapter, number))
              else if (requireVerse) {
                setSelectedChapter(number)
                onNavigate()
              } else onSelect(chapterResult(number))
            }}
          >
            <Text>{number}</Text>
          </TouchableBox>
        ))}
      </Box>
    </Box>
  )
}
