import { useAtom, useAtomValue } from 'jotai/react'
import { useEffect, useRef } from 'react'
import { useHinge, type HingeStatus } from 'expo-hinge'
import { Platform, useWindowDimensions } from 'react-native'
import { readingModeAtom, readingScreenOpenAtom } from '~state/readingMode'
import { isResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'

/**
 * A foldable half open and held like a book: the hinge runs down the middle of a landscape
 * window. expo-hinge gives no fold bounds; on the iPhone Duo the fold is the window's middle.
 */
export const isBookPose = ({
  hingeStatus,
  width,
  height,
}: {
  hingeStatus: HingeStatus | undefined
  width: number
  height: number
}) => hingeStatus === 'partiallyOpen' && width > height

/** Every platform: iOS's WebKit, Android's WebView and the web lay the pages out alike. */
const READING_MODE_PLATFORM = true

const useFoldedLikeABook = () => {
  const { width, height } = useWindowDimensions()
  const hinge = useHinge()
  return READING_MODE_PLATFORM && isBookPose({ hingeStatus: hinge?.status, width, height })
}

/** Whether the screen lets the reader enter reading mode now. */
export const useReadingModeAvailable = () => {
  const dimensions = useWindowDimensions()
  const folded = useFoldedLikeABook()
  // The web's reader fills the window from the wide workspace only (WorkspaceLayout): a phone's
  // browser keeps the usual page.
  const webRoom = Platform.OS !== 'web' || isResponsiveWorkspace(dimensions)
  // Any window, upright or on its side: a small one shows one page at a time (bookPages.ts).
  return folded || (READING_MODE_PLATFORM && webRoom)
}

/** Whether the reader is in reading mode: the Bible turns pages like a book, alone on screen. */
export const useBookPose = () => {
  const on = useAtomValue(readingModeAtom)
  return useReadingModeAvailable() && on
}

/**
 * Mounted once: folding an iPhone Duo half open enters reading mode and unfolding it leaves; a
 * web window that no longer fits it (narrower than the workspace) leaves it too.
 *
 * `foldIsThePages`: the page shown opens like a book of its own (a child's story), so folding there
 * is for it, and leaving it still folded does not open the Bible either.
 */
export const useReadingModeFollowsTheScreen = (foldIsThePages: boolean) => {
  const [on, setOn] = useAtom(readingModeAtom)
  const folded = useFoldedLikeABook()
  const available = useReadingModeAvailable()
  // Already folded when the app opens: it opens in reading mode.
  const wasFolded = useRef(false)
  useEffect(() => {
    if (folded != wasFolded.current) {
      wasFolded.current = folded
      setOn(folded && !foldIsThePages)
    }
  }, [folded, foldIsThePages, setOn])
  useEffect(() => {
    if (on && !available) setOn(false)
  }, [on, available, setOn])
}

/**
 * Whether this reader turns pages like a book: only the one on reading mode's screen, so another
 * reader keeps its usual page.
 */
export const useReaderBookPose = () => {
  const onReadingScreen = useAtomValue(readingScreenOpenAtom)
  return useBookPose() && onReadingScreen
}
