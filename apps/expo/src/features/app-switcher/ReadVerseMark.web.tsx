import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { findPageVerse, observeTextWidth } from '~features/bible/BibleDOM/biblePage'
import { radii } from '~common/ui/surfaces'
import { useTheme } from '~themes/ThemeProvider'
import { findTabPage } from './tabPages.web'

const WIDTH = 3
/** Between the bar and the text. */
const GAP = 8
/** The text settles after it is shown: its fonts, its titles, the chapter that replaces it. */
const SETTLING_MS = [100, 500, 1500]

/** The bar at the left of the verse read, in the text that leads and in those that follow it. */
export default function ReadVerseMark({ tabId, verse }: { tabId: string; verse: number }) {
  const theme = useTheme()
  const [page, setPage] = useState<HTMLElement | null>(null)
  const markRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const current = findTabPage(tabId) ?? null
      setPage(current)
      const mark = markRef.current
      const ground = mark?.offsetParent
      const element = current && findPageVerse(current, `verset-${verse}`)
      if (!mark || !ground) return
      mark.style.visibility = element?.offsetHeight ? 'visible' : 'hidden'
      if (!element) return
      const frame = ground.getBoundingClientRect()
      const text = (element.parentElement ?? element).getBoundingClientRect()
      const { top, height } = element.getBoundingClientRect()
      mark.style.top = `${top - frame.top + ground.scrollTop}px`
      mark.style.left = `${Math.max(3, text.left - frame.left - GAP - WIDTH)}px`
      mark.style.height = `${height}px`
    }
    measure()
    const text = page && findPageVerse(page, `verset-${verse}`)?.parentElement
    const stopWidth = observeTextWidth(page, measure)
    const observer = new ResizeObserver(measure)
    if (text) observer.observe(text)
    const timers = SETTLING_MS.map(delay => setTimeout(measure, delay))
    return () => {
      stopWidth()
      observer.disconnect()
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
