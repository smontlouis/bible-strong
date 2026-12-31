import { findTabSurface } from '../tabPages.web'

/** A text loads, then goes to its own verse: the place is held until that is over. */
const WAIT_MS = 4000
const HOLD_MS = 600

/** A ScrollView of React Native puts a `scrollTo` of its own on its element, with other options. */
const scrollElementTo: (options: ScrollToOptions) => void = Element.prototype.scrollTo

const findScroller = (tabId: string, room: number) => {
  const elements = findTabSurface(tabId)?.querySelectorAll<HTMLElement>('*') ?? []
  return [...elements]
    .filter(
      element =>
        element.scrollHeight - element.clientHeight >= room &&
        /auto|scroll/.test(getComputedStyle(element).overflowY)
    )
    .sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0]
}

const hold = (tabId: string, top: number) => {
  const start = Date.now()
  let placedAt: number | undefined
  const stop = () => {
    clearInterval(timer)
    for (const type of ['wheel', 'pointerdown', 'keydown']) removeEventListener(type, stop, true)
  }
  const timer = setInterval(() => {
    const now = Date.now()
    if (now - (placedAt ?? start) > (placedAt ? HOLD_MS : WAIT_MS)) return stop()
    const scroller = findScroller(tabId, top)
    if (!scroller) return
    placedAt ??= now
    if (Math.abs(scroller.scrollTop - top) > 1) {
      scrollElementTo.call(scroller, { top, behavior: 'instant' })
    }
  }, 50)
  // The reader moved: the place is theirs from there.
  for (const type of ['wheel', 'pointerdown', 'keydown']) addEventListener(type, stop, true)
}

/** Keeps how far the pages of these Tabs are read, before they close. Returns the way back there. */
export const rememberTabScroll = (tabIds: string[]) => {
  const places = tabIds.flatMap(tabId => {
    const top = findScroller(tabId, 1)?.scrollTop
    return top ? [{ tabId, top }] : []
  })
  return () => {
    for (const { tabId, top } of places) hold(tabId, top)
  }
}
