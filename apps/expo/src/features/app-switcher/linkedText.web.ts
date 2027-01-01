import {
  findPageVerses,
  getPageReadingLine,
  getPageScroller,
} from '~features/bible/BibleDOM/biblePage'
import {
  getDOMScrollHeight,
  getDOMScrollTop,
  getDOMViewportHeight,
  getDOMViewportTop,
} from '~features/bible/BibleDOM/domScroll'
import { LINKED_LINE_SHARE, type LinkedText, type TextView, type VersePlace } from './linkedScroll'

export type PageText = LinkedText &
  TextView & {
    scroller: ReturnType<typeof getPageScroller>
    scrollTop: number
    /** Where the first verse starts and where the last one ends. */
    start: number
    end: number
    /** Where each verse starts, by its number. */
    verses: Map<number, number>
    elements: Map<number, HTMLElement>
    /** Where what scrolls starts on the screen, once scrolled. */
    contentTop: number
  }

/**
 * Where a verse starts in the height of its text. Several verses can start on one line: each
 * stands as far down that line as it starts along it, so that the text never goes on by jumps.
 */
const getVerseStart = (element: HTMLElement, left: number, right: number, isRtl: boolean) => {
  const [line] = element.getClientRects()
  if (!line) return element.getBoundingClientRect().top
  if (getComputedStyle(element).display !== 'inline' || right <= left) return line.top
  const along = isRtl ? right - line.right : line.left - left
  return line.top + Math.min(1, Math.max(0, along / (right - left))) * line.height
}

const getVerseNumber = (element: HTMLElement) => Number(element.id.replace('verset-', ''))

/** Where each verse of a reader's page stands in what it scrolls. */
export const measurePageText = (page: HTMLElement): PageText | null => {
  const elements = findPageVerses(page)
  if (!elements.length) return null
  const scroller = getPageScroller(page)
  const scrollTop = getDOMScrollTop(scroller)
  const viewportTop = getDOMViewportTop(scroller)
  const viewportHeight = getDOMViewportHeight(scroller)
  const toContent = (top: number) => top - viewportTop + scrollTop
  const boxes = elements.map(element => element.getBoundingClientRect())
  const left = Math.min(...boxes.map(box => box.left))
  const right = Math.max(...boxes.map(box => box.right))
  const isRtl = getComputedStyle(elements[0]).direction === 'rtl'
  const headerHeight = getPageReadingLine(page) - viewportTop
  return {
    scroller,
    scrollTop,
    maxScroll: Math.max(0, getDOMScrollHeight(scroller) - viewportHeight),
    top: headerHeight,
    bottom: viewportHeight,
    line: headerHeight + (viewportHeight - headerHeight) * LINKED_LINE_SHARE,
    start: toContent(boxes[0].top),
    end: toContent(Math.max(...boxes.map(box => box.bottom))),
    contentTop: viewportTop - scrollTop,
    elements: new Map(elements.map(element => [getVerseNumber(element), element])),
    verses: new Map(
      elements.map(element => [
        getVerseNumber(element),
        toContent(getVerseStart(element, left, right, isRtl)),
      ])
    ),
  }
}

/**
 * Top and bottom of the lines of the verses. The number may stand alone at the end of the line
 * before, and the box of a verse ignores the words of an interlinear stacked in its lines.
 */
export const measureVerseLines = (verses: HTMLElement[]) => {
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

/** Where a verse of a measured page starts and ends, down to the bottom of its last line. */
export const getVersePlace = (text: PageText, verse: number): VersePlace | undefined => {
  const start = text.verses.get(verse)
  const element = text.elements.get(verse)
  if (start === undefined || !element) return undefined
  const { bottom } = measureVerseLines([element])
  return { start, end: Math.max(start, bottom - text.contentTop) }
}
