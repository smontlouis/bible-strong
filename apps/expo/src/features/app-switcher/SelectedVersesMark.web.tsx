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
const findBlock = (element: HTMLElement): HTMLElement => {
  let block = element.parentElement ?? element
  while (block.parentElement && /^(inline|contents)/.test(getComputedStyle(block).display)) {
    block = block.parentElement
  }
  return block
}

/**
 * Top and bottom of the lines of the verses. The number may stand alone at the end of the line
 * before, and the box of a verse ignores the words of an interlinear stacked in its lines.
 */
const measureLines = (verses: HTMLElement[]) => {
  let top = Infinity
  let bottom = -Infinity
  const texts = verses.flatMap(verse => [
    ...verse.querySelectorAll('[data-verse-text], [data-verse-text] *'),
  ])
  for (const element of texts.length ? texts : verses) {
    for (const box of element.getClientRects()) {
      if (box.width < 2) continue
      top = Math.min(top, box.top)
      bottom = Math.max(bottom, box.bottom)
    }
  }
  return { top, bottom }
}

/**
 * The bar beside verses selected in a text linked to this one, on the side its lines start from:
 * the left, or the right of a Hebrew text.
 */
export default function SelectedVersesMark({ tabId, start, end }: VerseRun) {
  const theme = useTheme()
  const [page, setPage] = useState<HTMLElement | null>(null)
  const markRef = useRef<HTMLDivElement>(null)

  // Each frame checks where the verses are: what stands above them, the size of the text or the
  // width of the tile moves them without a sign the bar could wait for.
  useLayoutEffect(() => {
    let frame = 0
    let lastVerses: HTMLElement[] = []
    let lastPlace = ''
    const place = () => {
      const current = findTabPage(tabId) ?? null
      setPage(current)
      const mark = markRef.current
      const ground = mark?.offsetParent
      if (!mark || !ground) return
      const verses = []
      for (let verse = start; verse <= end; verse++) {
        const element = findPageVerse(current, `verset-${verse}`)
        if (element?.offsetHeight) verses.push(element)
      }
      mark.style.visibility = verses.length ? 'visible' : 'hidden'
      if (!verses.length) return
      const block = findBlock(verses[0])
      const blockBox = block.getBoundingClientRect()
      const groundBox = ground.getBoundingClientRect()
      const originTop = groundBox.top - ground.scrollTop
      const boxes = [verses[0], verses[verses.length - 1]].map(verse =>
        verse.getBoundingClientRect()
      )
      const newPlace = [
        ...boxes.flatMap(box => [box.top - originTop, box.height]),
        blockBox.left - groundBox.left,
        blockBox.width,
        blockBox.height,
        ground.clientWidth,
      ]
        .map(Math.round)
        .join()
      const isSameText =
        verses.length === lastVerses.length && verses.every((verse, i) => verse === lastVerses[i])
      if (isSameText && newPlace === lastPlace) return
      lastVerses = verses
      lastPlace = newPlace
      const { top, bottom } = measureLines(verses)
      const { direction, paddingLeft, paddingRight } = getComputedStyle(block)
      const left =
        direction === 'rtl'
          ? Math.min(
              ground.clientWidth - WIDTH,
              blockBox.right - groundBox.left - parseFloat(paddingRight) + GAP
            )
          : Math.max(0, blockBox.left - groundBox.left + parseFloat(paddingLeft) - GAP - WIDTH)
      mark.style.top = `${top - originTop}px`
      mark.style.left = `${left}px`
      mark.style.height = `${bottom - top}px`
    }
    const follow = () => {
      place()
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [tabId, start, end])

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
