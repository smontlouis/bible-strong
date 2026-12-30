import type { SelectionBarTarget } from './types'

export type SelectionPlace = {
  /** Where the first line starts: its left, or its right in a Hebrew text. */
  start: number
  top: number
  bottom: number
  isRightToLeft: boolean
  element: HTMLElement
}

/** A verse of the reader: parallel reading shows it once for each version. */
const findVerse = (root: ParentNode, verseKey: string, version: string) => {
  const elements = [...root.querySelectorAll<HTMLElement>(`[data-verse-key="${verseKey}"]`)]
  return elements.find(element => element.dataset.version === version) ?? elements[0]
}

const getLines = (element: Element) =>
  [...element.getClientRects()].filter(line => line.width > 0 && line.height > 0)

const isRightToLeft = (element: Element) => getComputedStyle(element).direction === 'rtl'

const findWords = (root: ParentNode, words: NonNullable<SelectionBarTarget['words']>) => {
  if (words !== 'selection') {
    const marks = [
      ...root.querySelectorAll<HTMLElement>(`[data-annotation-id="${words.annotationId}"]`),
    ].map(mark => mark.getBoundingClientRect())
    if (!marks.length) return undefined
    const top = Math.min(...marks.map(mark => mark.top))
    const firstLine = marks.filter(mark => mark.top < top + mark.height / 2)
    return {
      left: Math.min(...firstLine.map(mark => mark.left)),
      right: Math.max(...firstLine.map(mark => mark.right)),
      top,
      bottom: Math.max(...marks.map(mark => mark.bottom)),
    }
  }
  // The two handles of the selected words touch their first and last lines
  const [start, end] = ['start', 'end'].map(edge =>
    root.querySelector(`[data-words-handle="${edge}"]`)?.getBoundingClientRect()
  )
  if (!start) return undefined
  const left = start.left + start.width / 2
  return { left, right: left, top: start.bottom, bottom: end?.top ?? start.bottom }
}

/** Where the selection stands in the window. The text moves without a sign: read it each frame. */
export const locateSelection = (
  root: ParentNode,
  { verseKeys, version, words }: SelectionBarTarget
): SelectionPlace | undefined => {
  const verses = verseKeys.flatMap(verseKey => findVerse(root, verseKey, version) ?? [])
  const first = verses[0]
  if (!first) return undefined
  const rtl = isRightToLeft(first)
  const marked = words && findWords(root, words)
  if (marked) {
    return {
      start: rtl ? marked.right : marked.left,
      top: marked.top,
      bottom: marked.bottom,
      isRightToLeft: rtl,
      element: first,
    }
  }
  const line = getLines(first)[0]
  const lastLine = getLines(verses[verses.length - 1]).at(-1)
  if (!line || !lastLine) return undefined
  return {
    start: rtl ? line.right : line.left,
    top: line.top,
    bottom: lastLine.bottom,
    isRightToLeft: rtl,
    element: first,
  }
}

/** The column of text a verse belongs to: its lines are laid out in the first block around it. */
export const getColumn = (text: HTMLElement) => {
  let block = text
  while (block.parentElement && /^(inline|contents)/.test(getComputedStyle(block).display)) {
    block = block.parentElement
  }
  const { left, right } = block.getBoundingClientRect()
  return { left, right }
}

/** What scrolls the text of a reader. */
export const findScroller = (viewport: HTMLElement, text: HTMLElement) => {
  let scroller = text.parentElement
  while (
    scroller &&
    scroller !== viewport &&
    !/auto|scroll/.test(getComputedStyle(scroller).overflowY)
  ) {
    scroller = scroller.parentElement
  }
  return scroller ?? viewport
}

/** The part of the reader its text scrolls in: the bar stays inside. */
export const getReaderBounds = (viewport: HTMLElement, text: HTMLElement) => {
  const reader = viewport.getBoundingClientRect()
  const box = findScroller(viewport, text).getBoundingClientRect()
  // The text scrolls under the header of its window
  const header = viewport.querySelector('[data-window-header]')?.getBoundingClientRect()
  return {
    left: Math.max(reader.left, box.left),
    right: Math.min(reader.right, box.right),
    top: Math.max(reader.top, box.top, header?.height ? header.bottom : 0),
    bottom: Math.min(reader.bottom, box.bottom),
  }
}

/** The reader is on screen: not unmounted, collapsed, hidden or moved out of the window. */
export const isReaderShown = (element: HTMLElement) => {
  if (!element.isConnected) return false
  const rect = element.getBoundingClientRect()
  if (rect.width < 1 || rect.height < 1 || rect.right <= 0 || rect.left >= window.innerWidth)
    return false
  return element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true
}
