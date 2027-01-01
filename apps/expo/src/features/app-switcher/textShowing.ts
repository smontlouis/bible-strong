import type { NavigableRoute } from '~navigation/publicRouteNormalization'
import { getBibleContextDisplayMode } from '~state/bibleTabRecipes'
import { convertPlace } from '~state/tabFollowing'
import type { BibleTab } from '~state/tabs'
import { showsAskedVersion } from './tabRoutes'

/** The verse a link to a passage asks for. */
export const getAskedVerse = (tab: BibleTab, asked: NavigableRoute) =>
  Number(tab.data.focusVerses?.[0] ?? asked.params?.verse)

/** Among texts, the first one open on the chapter of a verse, and that verse in its numbering. */
export const findTextShowing = (
  texts: BibleTab[],
  { data }: BibleTab,
  verse: number,
  route: NavigableRoute
): { text: BibleTab; verse: number } | undefined => {
  const { selectedBook, selectedChapter, selectedVersion } = data
  const asked = {
    book: selectedBook.Numero,
    chapter: selectedChapter,
    verse,
    version: selectedVersion,
  }
  for (const text of texts) {
    const place = convertPlace(asked, text.data.selectedVersion)
    if (
      showsAskedVersion(text.data, route) &&
      getBibleContextDisplayMode(text.data) === 'fullChapter' &&
      text.data.selectedBook.Numero === place.book &&
      text.data.selectedChapter === place.chapter
    ) {
      return { text, verse: place.verse }
    }
  }
  return undefined
}

/** Among texts, the one that shows what another does: its version, its chapter, at its verse. */
export const findTextLike = (texts: BibleTab[], text: BibleTab) => {
  const { focusVerses, selectedVerse, selectedVersion, bookIntro } = text.data
  if (bookIntro) return undefined
  return findTextShowing(texts, text, Number(focusVerses?.[0] ?? selectedVerse), {
    pathname: '',
    params: { version: selectedVersion },
  })
}
