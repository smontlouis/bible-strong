import { useEffect, useState } from 'react'
import { Pressable } from 'react-native'
import { useTranslation } from 'react-i18next'
import { getDefaultStore } from 'jotai/vanilla'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { FeatherIcon } from '~common/ui/Icon'
import { readingModeAtom } from '~state/readingMode'
import { activeTabIndexAtom, tabsAtomsAtom } from '~state/tabs'
import { bookPageTurnAtom, bookRightToLeftAtom } from './bookPageTurn'
import ReadingModeBar from './ReadingModeBar'

/** Where the bar floats, from the window's top (its room: WorkspaceLayout). */
const BAR_TOP = 12
/** A trackpad's sideways move that turns a page, and the wait before the next turn. */
const WHEEL_THRESHOLD = 24
const WHEEL_COOLDOWN_MS = 450

/** The arrows' strips on the window's sides, in the pages' outer margins, and their room above
 * and below (the bar, the bottom capsule). */
const ARROW_STRIP_WIDTH = 56
const ARROW_STRIP_INSET = 72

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
 * An arrow in the pages' outer margin, as in Apple Books on the Mac: it shows while the pointer is
 * over its strip, and a click turns the page (past the chapter's last, to the next chapter).
 */
const PageArrow = ({ side }: { side: 'left' | 'right' }) => {
  const { t } = useTranslation()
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
        width: ARROW_STRIP_WIDTH,
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
      }}
    >
      {({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => (
        <FeatherIcon
          name={side === 'left' ? 'chevron-left' : 'chevron-right'}
          size={30}
          color="default"
          style={
            {
              opacity: pressed ? 0.9 : hovered ? 0.55 : 0,
              transitionProperty: 'opacity',
              transitionDuration: '150ms',
            } as object
          }
        />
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
      {hoverPointer && <PageArrow side="left" />}
      {hoverPointer && <PageArrow side="right" />}
      <ReadingModeBar top={BAR_TOP} onExit={() => setReadingMode(false)} />
    </>
  )
}
