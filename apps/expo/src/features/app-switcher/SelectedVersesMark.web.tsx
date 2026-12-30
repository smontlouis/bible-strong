import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { radii } from '~common/ui/surfaces'
import { findPageVerse } from '~features/bible/BibleDOM/biblePage'
import type { VerseRun } from '~state/tabFollowing'
import { useTheme } from '~themes/ThemeProvider'
import { findTabPage } from './tabPages.web'

const WIDTH = 3
/** Between the bar and the text. */
const GAP = 7
/** The text settles after it is shown: its fonts, its titles, the chapter that replaces it. */
const SETTLING_MS = [100, 500, 1500]

const findBlock = (element: HTMLElement): HTMLElement => {
  let block = element.parentElement ?? element
  while (block.parentElement && /^(inline|contents)/.test(getComputedStyle(block).display)) {
    block = block.parentElement
  }
  return block
}

/**
 * The bar beside verses selected in a text linked to this one, on the side its lines start from:
 * the left, or the right of a Hebrew text.
 */
export default function SelectedVersesMark({ tabId, start, end }: VerseRun) {
  const theme = useTheme()
  const [page, setPage] = useState<HTMLElement | null>(null)
  const markRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    let frame = 0
    const measure = () => {
      const current = findTabPage(tabId) ?? null
      setPage(current)
      const mark = markRef.current
      const ground = mark?.offsetParent
      if (!mark || !ground) return
      // Neither the page nor a verse has a box to watch: what scrolls, and the block of the text.
      resizes.observe(ground)
      const verses = []
      for (let verse = start; verse <= end; verse++) {
        const element = findPageVerse(current, `verset-${verse}`)
        if (element?.offsetHeight) verses.push(element)
      }
      mark.style.visibility = verses.length ? 'visible' : 'hidden'
      if (!verses.length) return
      const block = findBlock(verses[0])
      resizes.observe(block)
      const { top: groundTop, left: groundLeft } = ground.getBoundingClientRect()
      const boxes = verses.map(verse => verse.getBoundingClientRect())
      const top = Math.min(...boxes.map(box => box.top))
      const bottom = Math.max(...boxes.map(box => box.bottom))
      const { left, right } = block.getBoundingClientRect()
      const { direction, paddingLeft, paddingRight } = getComputedStyle(block)
      const x =
        direction === 'rtl'
          ? Math.min(
              ground.clientWidth - WIDTH,
              right - groundLeft - parseFloat(paddingRight) + GAP
            )
          : Math.max(0, left - groundLeft + parseFloat(paddingLeft) - GAP - WIDTH)
      mark.style.top = `${top - groundTop + ground.scrollTop}px`
      mark.style.left = `${x}px`
      mark.style.height = `${bottom - top}px`
    }
    const measureSoon = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const resizes = new ResizeObserver(measureSoon)
    // The text may come long after its page, and its verses be replaced.
    const changes = new MutationObserver(measureSoon)
    measure()
    if (page) changes.observe(page, { childList: true, subtree: true })
    const timers = SETTLING_MS.map(delay => setTimeout(measure, delay))
    return () => {
      cancelAnimationFrame(frame)
      changes.disconnect()
      resizes.disconnect()
      timers.forEach(clearTimeout)
    }
  }, [tabId, start, end, page])

  if (!page) return null
  return createPortal(
    <div
      ref={markRef}
      data-selected-verses-mark={start === end ? start : `${start}-${end}`}
      style={{
        position: 'absolute',
        // Over the grounds of the page, under the header.
        zIndex: 1,
        visibility: 'hidden',
        width: WIDTH,
        borderRadius: radii.pill,
        background: theme.colors.primary,
        pointerEvents: 'none',
      }}
    />,
    page
  )
}
