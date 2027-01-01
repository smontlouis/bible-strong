import { getDOMScrollTarget, getDOMViewportTop } from './domScroll'

/**
 * The element around one reader's page. On the web several readers share the document, each with
 * its own `verset-1`: what a reader looks for in its page is looked for under this element.
 */
export const BIBLE_PAGE_SELECTOR = '[data-bible-page]'

/** The page an element of a reader belongs to; the whole document when it stands alone. */
export const getBiblePage = (element: Element | null | undefined): ParentNode =>
  element?.closest(BIBLE_PAGE_SELECTOR) ?? document

/** One verse of the reader's page, by its element id (`verset-3`). */
export const findPageVerse = (element: Element | null | undefined, verseId: string) =>
  getBiblePage(element).querySelector<HTMLElement>(`[id="${verseId}"]`)

/** Every verse of the reader's page, in the order of the text. */
export const findPageVerses = (element: Element | null | undefined) => [
  ...getBiblePage(element).querySelectorAll<HTMLElement>('[id^="verset-"]'),
]

/** What scrolls the text of a page. */
export const getPageScroller = (page: HTMLElement) =>
  getDOMScrollTarget(findPageVerses(page)[0] ?? page)

/** The top of what the reader sees of a page, under its header, from the top of the window. */
export const getPageReadingLine = (page: HTMLElement) =>
  getDOMViewportTop(getPageScroller(page)) +
  (Number.parseFloat(getComputedStyle(page).getPropertyValue('--header-height')) || 0)

/** Height of this reader's header, under which its sticky parts stand (`--header-height`). */
export const setPageHeaderHeight = (element: Element | null | undefined, height: number) => {
  const page = element?.closest<HTMLElement>(BIBLE_PAGE_SELECTOR) ?? document.documentElement
  page.style.setProperty('--header-height', `${height}px`)
}

/** The box around the text: its `clientWidth` is the room there is, without a scroll bar. */
export const findTextBox = (element: HTMLElement | null) => {
  let box = element?.parentElement ?? null
  // The page's own element, among others, takes no place (`display: contents`).
  while (box && !box.clientWidth) box = box.parentElement
  return box
}

/**
 * Calls back when the text of an element takes another width: with the window, or with the column
 * its Tab stands in, whose edge moves while the window keeps its size.
 */
export const observeTextWidth = (element: HTMLElement | null, onChange: () => void) => {
  if (!element || typeof ResizeObserver === 'undefined') return () => {}
  let width = element.clientWidth
  const observer = new ResizeObserver(() => {
    if (element.clientWidth === width) return
    width = element.clientWidth
    onChange()
  })
  observer.observe(element)
  return () => observer.disconnect()
}
