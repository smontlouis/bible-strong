import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { findPageVerse } from '~features/bible/BibleDOM/biblePage'
import { radii } from '~common/ui/surfaces'
import { useTheme } from '~themes/ThemeProvider'
import { findTabPage } from './tabPages.web'

const WIDTH = 3
/** Between the bar and the text. */
const GAP = 8
/** The text settles after it is shown: its fonts, its titles, the chapter that replaces it. */
const SETTLING_MS = [100, 500, 1500]

const findBlock = (element: HTMLElement): HTMLElement => {
  let block = element.parentElement ?? element
  while (block.parentElement && /^(inline|contents)/.test(getComputedStyle(block).display)) {
    block = block.parentElement
  }
  return block
}

/** The bar at the left of the verse read, in the text that leads and in those that follow it. */
export default function ReadVerseMark({ tabId, verse }: { tabId: string; verse: number }) {
  const theme = useTheme()
  const [page, setPage] = useState<HTMLElement | null>(null)
  const markRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    let frame = 0
    const resizes = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    })
    const measure = () => {
      const current = findTabPage(tabId) ?? null
      setPage(current)
      const mark = markRef.current
      const ground = mark?.offsetParent
      const element = current && findPageVerse(current, `verset-${verse}`)
      if (!mark || !ground) return
      mark.style.visibility = element?.offsetHeight ? 'visible' : 'hidden'
      // Neither the page nor a verse has a box to watch: what scrolls, and the block of the text.
      resizes.observe(ground)
      if (!element) return
      const block = findBlock(element)
      resizes.observe(block)
      const { top: groundTop, left: groundLeft } = ground.getBoundingClientRect()
      const { top, height } = element.getBoundingClientRect()
      mark.style.top = `${top - groundTop + ground.scrollTop}px`
      mark.style.left = `${Math.max(3, block.getBoundingClientRect().left - groundLeft - GAP - WIDTH)}px`
      mark.style.height = `${height}px`
    }
    measure()
    // The text may come long after its page, and its verses be replaced.
    const changes = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    })
    if (page) changes.observe(page, { childList: true, subtree: true })
    const timers = SETTLING_MS.map(delay => setTimeout(measure, delay))
    return () => {
      cancelAnimationFrame(frame)
      changes.disconnect()
      resizes.disconnect()
      timers.forEach(clearTimeout)
    }
  }, [tabId, verse, page])

  if (!page) return null
  return createPortal(
    <div
      ref={markRef}
      data-read-verse-mark={verse}
      style={{
        position: 'absolute',
        // Over the grounds of the page, under the header.
        zIndex: 1,
        visibility: 'hidden',
        width: WIDTH,
        borderRadius: radii.pill,
        background: theme.colors.primary,
        pointerEvents: 'none',
        transition: 'top 160ms ease-out, height 160ms ease-out',
      }}
    />,
    page
  )
}
