import { useEffect, useState } from 'react'
import { Pressable, useWindowDimensions } from 'react-native'
import { useTranslation } from 'react-i18next'
import { getDefaultStore } from 'jotai/vanilla'
import { useAtomValue, useSetAtom } from 'jotai/react'
import Svg, { Path } from 'react-native-svg'
import { useTheme } from '~themes/ThemeProvider'
import { readingControlsShownAtom, readingModeAtom } from '~state/readingMode'
import { getBookGeometry, pagesFor } from './BibleDOM/bookPages'
import { activeTabIndexAtom, tabsAtomsAtom } from '~state/tabs'
import { bookPageTurnAtom, bookRightToLeftAtom } from './bookPageTurn'
import ReadingModeBar from './ReadingModeBar'
import ReadingPassageCapsule from './ReadingPassageCapsule'

/** Where the bar floats, from the window's top (its room: WorkspaceLayout). */
const BAR_TOP = 12
/** A trackpad's sideways move that turns a page, and the wait before the next turn. */
const WHEEL_THRESHOLD = 24
const WHEEL_COOLDOWN_MS = 450

/** The arrows' room above and below (the bar, the bottom capsule). */
const ARROW_STRIP_INSET = 72
/** The chevron's size, as Apple Books draws it on the Mac. */
const ARROW_WIDTH = 12
const ARROW_HEIGHT = 30

/** The element a key typed goes to, when it is not the page's: a field, an editor. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

const activeTabId = () => {
  const store = getDefaultStore()
  const tabAtom = store.get(tabsAtomsAtom)[store.get(activeTabIndexAtom)]
  return tabAtom ? store.get(tabAtom).id : undefined
}
const turn = (direction: 'next' | 'previous') => {
  const tabId = activeTabId()
  if (tabId) getDefaultStore().set(bookPageTurnAtom, { tabId, direction, id: Date.now() })
}

/** A pointer that hovers: a mouse or a trackpad, not a finger. */
const useHoverPointer = () => {
  const [hover, setHover] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches
  )
  useEffect(() => {
    const query = window.matchMedia('(hover: hover)')
    const update = () => setHover(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return hover
}

/**
 * An arrow in the page's outer margin, beside the text, as in Apple Books on the Mac. It shows
 * with the bar and the status bar, and whenever the pointer is over its margin; a click there
 * turns the page (past the chapter's last, to the next chapter).
 */
const PageArrow = ({
  side,
  margin,
  shown,
}: {
  side: 'left' | 'right'
  /** The margin's width: from the window's edge to the text. */
  margin: number
  shown: boolean
}) => {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const tabId = activeTabId()
  const rightToLeft = useAtomValue(bookRightToLeftAtom)[tabId ?? ''] ?? false
  // Hebrew's next page lies on the left.
  const direction = (side === 'right') !== rightToLeft ? 'next' : 'previous'
  return (
    <Pressable
      testID={`reading-mode-arrow-${side}`}
      accessibilityRole="button"
      accessibilityLabel={t(
        direction === 'next' ? 'bible.readingMode.nextPage' : 'bible.readingMode.previousPage'
      )}
      onPress={() => turn(direction)}
      style={{
        position: 'absolute',
        top: ARROW_STRIP_INSET,
        bottom: ARROW_STRIP_INSET,
        [side]: 0,
        width: margin,
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
      }}
    >
      {({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => (
        // Tall and thin, as Books draws it.
        <Svg
          width={ARROW_WIDTH}
          height={ARROW_HEIGHT}
          viewBox={`0 0 ${ARROW_WIDTH} ${ARROW_HEIGHT}`}
          style={
            {
              opacity: pressed ? 1 : hovered ? 0.8 : shown ? 0.45 : 0,
              transitionProperty: 'opacity',
              transitionDuration: '150ms',
            } as object
          }
        >
          <Path
            d={
              side === 'left'
                ? `M ${ARROW_WIDTH - 1} 1 L 1 ${ARROW_HEIGHT / 2} L ${ARROW_WIDTH - 1} ${ARROW_HEIGHT - 1}`
                : `M 1 1 L ${ARROW_WIDTH - 1} ${ARROW_HEIGHT / 2} L 1 ${ARROW_HEIGHT - 1}`
            }
            stroke={colors.default}
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      )}
    </Pressable>
  )
}

/**
 * Reading mode's buttons on the web, which has no route for it: its bar floats over the reader
 * (WorkspaceLayout). The arrow keys, Page Up/Down, Space and a trackpad's sideways swipe turn the
 * pages, and so do the arrows in the side margins, and Escape leaves.
 */
export default function ReadingModeToolbar() {
  const setReadingMode = useSetAtom(readingModeAtom)
  const hoverPointer = useHoverPointer()
  const shown = useAtomValue(readingControlsShownAtom)
  // The pages are laid out on the window (bookPages.ts): their outer margins, where the arrows go.
  const screen = useWindowDimensions()
  const geometry = getBookGeometry(
    screen.width,
    screen.width / 2,
    pagesFor(screen.width, screen.height)
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTyping(event.target)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape') {
        event.preventDefault()
        setReadingMode(false)
        return
      }
      // Hebrew's next page lies on the left.
      const tabId = activeTabId()
      const rightToLeft = Boolean(tabId && getDefaultStore().get(bookRightToLeftAtom)[tabId])
      const forward = rightToLeft ? 'ArrowLeft' : 'ArrowRight'
      const backward = rightToLeft ? 'ArrowRight' : 'ArrowLeft'
      const direction =
        event.key === forward || event.key === 'PageDown' || event.key === ' '
          ? 'next'
          : event.key === backward || event.key === 'PageUp'
            ? 'previous'
            : null
      if (!direction) return
      event.preventDefault()
      turn(direction)
    }
    // A trackpad's sideways swipe turns them too, one page per gesture.
    let wheelTurnedAt = 0
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || !(event.target instanceof Element)) return
      if (event.target.closest('[role="dialog"], [aria-modal="true"]')) return
      // A mouse wheel's vertical turn turns nothing: only a sideways swipe of a trackpad does.
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
      const delta = event.deltaX
      if (Math.abs(delta) < WHEEL_THRESHOLD) return
      event.preventDefault()
      if (event.timeStamp - wheelTurnedAt < WHEEL_COOLDOWN_MS) return
      wheelTurnedAt = event.timeStamp
      turn(delta > 0 ? 'next' : 'previous')
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('wheel', onWheel)
    }
  }, [setReadingMode])

  return (
    <>
      {hoverPointer && <PageArrow side="left" margin={geometry.paddingLeft} shown={shown} />}
      {hoverPointer && <PageArrow side="right" margin={geometry.paddingRight} shown={shown} />}
      <ReadingModeBar top={BAR_TOP} onExit={() => setReadingMode(false)} />
      <ReadingPassageCapsule />
    </>
  )
}
