import { Redirect } from 'expo-router'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useEffect } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Box from '~common/ui/Box'
import { FloatingMiniPlayer } from '~features/app-switcher/WorkspaceLayout'
import { WorkspaceReaderHost } from '~features/app-switcher/WorkspaceReader'
import BookPageCurl from '~features/bible/BookPageCurl'
import ReadingModeToolbar from '~features/bible/ReadingModeToolbar'
import { useBookPageCurl } from '~features/bible/useBookPageCurl'
import {
  readingControlsShownAtom,
  readingModeAtom,
  readingScreenOpenAtom,
} from '~state/readingMode'
import { activeTabIndexAtom, tabsAtomsAtom } from '~state/tabs'

/**
 * Reading mode as a screen of the stack. The workspace's reader moves here (WorkspaceReader) and
 * reads its active Bible tab page by page, its buttons in the native header (on an iPhone Duo held
 * open, the status bar's column). Leaving the screen leaves reading mode, and the reader goes
 * back to the workspace with its page.
 */
export default function ReadingRoute() {
  const tabsAtoms = useAtomValue(tabsAtomsAtom)
  const activeTabIndex = useAtomValue(activeTabIndexAtom)
  const tab = useAtomValue(tabsAtoms[activeTabIndex] ?? tabsAtoms[0])
  const setReadingMode = useSetAtom(readingModeAtom)
  const setReadingScreenOpen = useSetAtom(readingScreenOpenAtom)
  const setControlsShown = useSetAtom(readingControlsShownAtom)
  const bookPageCurl = useBookPageCurl()
  const insets = useSafeAreaInsets()
  useEffect(() => {
    setControlsShown(false)
    setReadingMode(true)
    setReadingScreenOpen(true)
    return () => {
      setReadingScreenOpen(false)
      setReadingMode(false)
      setControlsShown(false)
    }
  }, [setReadingMode, setReadingScreenOpen, setControlsShown])
  if (tab?.type !== 'bible') return <Redirect href="/" />
  return (
    // Opaque: the screen is laid over the workspace (FullAppRuntime).
    <Box className="flex-1 bg-background">
      <ReadingModeToolbar />
      <WorkspaceReaderHost layout="reading" />
      {/* Over the pages, so their outer margins take the finger first. */}
      {bookPageCurl && <BookPageCurl enabled />}
      {/* Held like a book, the small audio player sits over the fold, between the two pages. */}
      <FloatingMiniPlayer bottom={12 + insets.bottom} centered reportsHeight={false} />
    </Box>
  )
}
