import { BIBLE_PAGE_SELECTOR } from '~features/bible/BibleDOM/biblePage'

const findTabSurface = (tabId: string) =>
  document.querySelector<HTMLElement>(`[data-tab-surface="${CSS.escape(tabId)}"]`)

/** The Bible page of a Tab of the web workspace, once its text is mounted. */
export const findTabPage = (tabId: string) =>
  findTabSurface(tabId)?.querySelector<HTMLElement>(BIBLE_PAGE_SELECTOR)

/** Another page may cover the Tabs, which then have no size. */
export const isTabOnScreen = (tabId: string) => !!findTabSurface(tabId)?.offsetWidth

/** The Tab an element stands in. */
export const findTabOfElement = (element: Element) =>
  element.closest<HTMLElement>('[data-tab-surface]')?.dataset.tabSurface
