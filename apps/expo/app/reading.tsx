import { Redirect } from 'expo-router'
import { useAtomValue, useSetAtom } from 'jotai/react'
import type { PrimitiveAtom } from 'jotai/vanilla'
import { useEffect, useState } from 'react'
import BibleTabScreen from '~features/bible/BibleTabScreen'
import BookPageCurl from '~features/bible/BookPageCurl'
import { useBookPageCurl } from '~features/bible/useBookPageCurl'
import { ReadingScreenContext } from '~helpers/useBookPose'
import { readingModeAtom } from '~state/readingMode'
import { activeTabIndexAtom, tabsAtomsAtom, type BibleTab } from '~state/tabs'

/**
 * Reading mode as a screen of the stack: the active Bible tab, page by page, its buttons in the
 * native header (on an iPhone Duo held open, the status bar's column). Leaving the screen leaves
 * reading mode.
 */
export default function ReadingRoute() {
  const tabsAtoms = useAtomValue(tabsAtomsAtom)
  const activeTabIndex = useAtomValue(activeTabIndexAtom)
  const setReadingMode = useSetAtom(readingModeAtom)
  const bookPageCurl = useBookPageCurl()
  // The tab it opened on, even if the tabs change behind it.
  const [tabAtom] = useState(() => tabsAtoms[activeTabIndex])
  const tab = useAtomValue(tabAtom ?? tabsAtoms[0])
  useEffect(() => {
    setReadingMode(true)
    return () => setReadingMode(false)
  }, [setReadingMode])
  if (!tabAtom || tab.type !== 'bible') return <Redirect href="/" />
  return (
    <ReadingScreenContext value>
      <BibleTabScreen bibleAtom={tabAtom as PrimitiveAtom<BibleTab>} isInTab={false} />
      {/* Over the pages, so their outer margins take the finger first. */}
      {bookPageCurl && <BookPageCurl enabled />}
    </ReadingScreenContext>
  )
}
