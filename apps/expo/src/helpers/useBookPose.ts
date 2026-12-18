import { useAtom, useAtomValue } from 'jotai/react'
import { createContext, useContext, useEffect, useRef } from 'react'
import { useHinge, type HingeStatus } from 'expo-hinge'
import { Platform, useWindowDimensions } from 'react-native'
import { readingModeAtom } from '~state/readingMode'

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

/**
 * A window that reads like a book: upright, one page at a time (an iPhone, an iPad held upright);
 * on its side, two pages when it is large enough (a landscape iPad, an iPhone Duo open flat). An
 * iPhone on its side is too short: a page would hold a few lines.
 */
export const READING_MODE_MIN_WIDTH = 900
export const READING_MODE_MIN_HEIGHT = 600
export const fitsReadingMode = ({ width, height }: { width: number; height: number }) =>
  height >= width || (width >= READING_MODE_MIN_WIDTH && height >= READING_MODE_MIN_HEIGHT)

/** iOS only for now: the pages are laid out and checked in WebKit. */
const READING_MODE_PLATFORM = Platform.OS === 'ios'

const useFoldedLikeABook = () => {
  const { width, height } = useWindowDimensions()
  const hinge = useHinge()
  return READING_MODE_PLATFORM && isBookPose({ hingeStatus: hinge?.status, width, height })
}

/** Whether the screen lets the reader enter reading mode now. */
export const useReadingModeAvailable = () => {
  const dimensions = useWindowDimensions()
  const folded = useFoldedLikeABook()
  return folded || (READING_MODE_PLATFORM && fitsReadingMode(dimensions))
}

/** Whether the reader is in reading mode: the Bible turns pages like a book, alone on screen. */
export const useBookPose = () => {
  const on = useAtomValue(readingModeAtom)
  return useReadingModeAvailable() && on
}

/**
 * Mounted once: folding an iPhone Duo half open enters reading mode and unfolding it leaves; a
 * screen that no longer fits it (turned upright, a narrower window) leaves it too.
 */
export const useReadingModeFollowsTheScreen = () => {
  const [on, setOn] = useAtom(readingModeAtom)
  const folded = useFoldedLikeABook()
  const available = useReadingModeAvailable()
  // Already folded when the app opens: it opens in reading mode.
  const wasFolded = useRef(false)
  useEffect(() => {
    if (folded != wasFolded.current) {
      wasFolded.current = folded
      setOn(folded)
    }
  }, [folded, setOn])
  useEffect(() => {
    if (on && !available) setOn(false)
  }, [on, available, setOn])
}

/** Set by reading mode's screen (app/reading.tsx): the reader inside it is the one held like a book. */
export const ReadingScreenContext = createContext(false)

/**
 * Whether this reader turns pages like a book: only the one on reading mode's screen, so the
 * workspace's reader left behind it keeps its usual page.
 */
export const useReaderBookPose = () => {
  const onReadingScreen = useContext(ReadingScreenContext)
  return useBookPose() && onReadingScreen
}
