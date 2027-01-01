import { radii } from '~common/ui/surfaces'
import { BIBLE_PAGE_SELECTOR } from '~features/bible/BibleDOM/biblePage'

export const findTabSurface = (tabId: string) =>
  document.querySelector<HTMLElement>(`[data-tab-surface="${CSS.escape(tabId)}"]`)

/** The Bible page of a Tab of the web workspace, once its text is mounted. */
export const findTabPage = (tabId: string) =>
  findTabSurface(tabId)?.querySelector<HTMLElement>(BIBLE_PAGE_SELECTOR)

/** Another page may cover the Tabs, which then have no size. */
export const isTabOnScreen = (tabId: string) => !!findTabSurface(tabId)?.offsetWidth

/** The Tab an element stands in. */
export const findTabOfElement = (element: Element) =>
  element.closest<HTMLElement>('[data-tab-surface]')?.dataset.tabSurface

/** Draws the eye to a Tab on screen: what was asked for is already there. */
export const pointOutTab = (tabId: string, color: string) => {
  const box = findTabSurface(tabId)?.getBoundingClientRect()
  if (!box?.width) return
  const frame = document.createElement('div')
  Object.assign(frame.style, {
    position: 'fixed',
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    boxSizing: 'border-box',
    border: `3px solid ${color}`,
    borderRadius: `${radii.control}px`,
    pointerEvents: 'none',
    zIndex: '899',
  })
  document.body.append(frame)
  frame
    .animate({ opacity: [0, 1, 1, 0] }, { duration: 700, easing: 'ease-out' })
    .finished.finally(() => frame.remove())
}
