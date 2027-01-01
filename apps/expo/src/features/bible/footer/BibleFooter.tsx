import { useAtomValue, useSetAtom } from 'jotai/react'
import { useReaderBookPose } from '~helpers/useBookPose'
import { bookCurlRequests, bookPageTurnAtom } from '../bookPageTurn'
import { PrimitiveAtom } from 'jotai/vanilla'
import { Book } from '~assets/bible_versions/books-desc'
import {
  getNextAvailableChapterLocation,
  getPreviousAvailableChapterLocation,
  resolveBibleCoverageCanonId,
} from '~helpers/bibleCoverage'
import type { BibleVersionCoverage } from '~helpers/biblesDb'
import { getBibleVersionCanonId } from '~helpers/bibleVersions'
import { isBookIntroduction } from '~state/bibleTabRecipes'
import {
  BibleTab,
  parallelDisplayModeAtom,
  useIsCurrentTab,
  VersionCode,
  visibleTabIdsAtom,
} from '~state/tabs'
import { canGoToNextPlanChapter, canGoToPreviousPlanChapter } from '../planPassage'
import BasicFooter from './BasicFooter'
import { useListenToShownPassage } from './useListenToShownPassage'

type BibleFooterProps = {
  book: Book
  chapter: number
  goToNextChapter: () => void
  goToPrevChapter: () => void
  disabled?: boolean
  version: VersionCode
  bibleAtom: PrimitiveAtom<BibleTab>
  coverage?: BibleVersionCoverage
  isInTab?: boolean
  /** Moving from one book to the next goes through its introduction (ADR-0121). */
  bookIntroductions?: boolean
}

/**
 * The reader's footer: the previous and next chapter, and the way into the audio player, which
 * plays the passage shown, or opens on it once it is the one heard. The player belongs to the app,
 * not to the tab (ADR-0116).
 */
const BibleFooter = ({
  bibleAtom,
  book,
  chapter,
  goToNextChapter,
  goToPrevChapter,
  disabled,
  version,
  coverage,
  isInTab = true,
  bookIntroductions = false,
}: BibleFooterProps) => {
  const bibleTab = useAtomValue(bibleAtom)
  const { onPlay, isPlaying, isLoading, hasError, heardWith } = useListenToShownPassage({
    bibleAtom,
    book,
    chapter,
    version,
    isInTab,
  })
  const getIsCurrentTab = useIsCurrentTab()
  const isCurrentTab = getIsCurrentTab(bibleAtom)
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const parallelDisplayMode = useAtomValue(parallelDisplayModeAtom)
  const bookPose = useReaderBookPose()
  const setBookPageTurn = useSetAtom(bookPageTurnAtom)

  // Beside the active Tab, a visible one keeps its arrows; the audio follows the active Tab.
  const isShownBeside =
    isInTab && !isCurrentTab && visibleTabIds.length > 1 && visibleTabIds.includes(bibleTab.id)

  if (isInTab && !isCurrentTab && !isShownBeside) {
    return null
  }

  const planPassage = bibleTab.data.planPassage
  const canonId = resolveBibleCoverageCanonId(coverage, getBibleVersionCanonId(version))
  const location = { book: book.Numero, chapter }
  // A Book introduction stands before the first chapter of its book (ADR-0121).
  const isIntroduction = isBookIntroduction(bibleTab.data)
  const previousLocation = getPreviousAvailableChapterLocation(book, chapter, coverage, canonId)
  const hasPreviousChapter =
    canGoToPreviousPlanChapter(planPassage, location) &&
    // Before Genesis 1 comes its introduction.
    (!!previousLocation || (!isIntroduction && bookIntroductions && book.Numero <= 66))
  // An introduction always leads on to its first chapter, as « Commencer » does.
  const hasNextChapter =
    isIntroduction ||
    (canGoToNextPlanChapter(planPassage, location) &&
      !!getNextAvailableChapterLocation(book, chapter, coverage, canonId))

  // Held like a book, the arrows turn the page; the page moves on to the chapter past its last one.
  const turnsPages =
    bookPose && isInTab && !isIntroduction && !bibleTab.data.parallelVersions?.length
  // The page curl plays the turn where it can (iOS); elsewhere the page changes without animation.
  const turnPage = (direction: 'next' | 'previous') => {
    if (bookCurlRequests.handle?.({ tabId: bibleTab.id, direction })) return
    setBookPageTurn({ tabId: bibleTab.id, direction, id: Date.now() })
  }

  const isParallel = Boolean(bibleTab.data.parallelVersions?.length)

  return (
    <BasicFooter
      isParallel={isParallel}
      hasColumns={isParallel && parallelDisplayMode === 'horizontal'}
      hidesAudio={isIntroduction || isShownBeside}
      onPlay={onPlay}
      onPrevChapter={
        turnsPages ? () => turnPage('previous') : hasPreviousChapter ? goToPrevChapter : undefined
      }
      onNextChapter={
        turnsPages ? () => turnPage('next') : hasNextChapter ? goToNextChapter : undefined
      }
      // The button turns to its playing look, with a spinner, as soon as the chapter loads.
      isPlaying={isPlaying || isLoading}
      isDisabled={disabled}
      isLoading={isLoading}
      hasError={hasError}
      type={heardWith === 'recorded' ? 'url' : 'tts'}
    />
  )
}

export default BibleFooter
