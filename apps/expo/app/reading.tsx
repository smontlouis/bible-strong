import { Redirect } from 'expo-router'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useEffect } from 'react'
import { View } from 'react-native'
import { WorkspaceReaderHost } from '~features/app-switcher/WorkspaceReader'
import BookPageCurl from '~features/bible/BookPageCurl'
import ReadingModeToolbar from '~features/bible/ReadingModeToolbar'
import ReadingPassageCapsule from '~features/bible/ReadingPassageCapsule'
import { useBookPageCurl } from '~features/bible/useBookPageCurl'
import { useReadingModeAvailable } from '~helpers/useBookPose'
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
  // Reading mode is not offered here (the web, Android, a screen too small): its URL opened
  // directly goes back to the workspace.
  const available = useReadingModeAvailable()
  useEffect(() => {
    if (!available) return
    setControlsShown(false)
    setReadingMode(true)
    setReadingScreenOpen(true)
    return () => {
      setReadingScreenOpen(false)
      setReadingMode(false)
      setControlsShown(false)
    }
  }, [available, setReadingMode, setReadingScreenOpen, setControlsShown])
  if (!available || tab?.type !== 'bible') return <Redirect href="/" />
  return (
    <View style={{ flex: 1 }}>
      <ReadingModeToolbar />
      <WorkspaceReaderHost layout="reading" />
      {/* Over the pages, so their outer margins take the finger first. */}
      {bookPageCurl && <BookPageCurl enabled />}
      <ReadingPassageCapsule />
    </View>
  )
}
