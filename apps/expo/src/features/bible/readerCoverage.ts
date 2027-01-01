/**
 * Whether another route stands over the reader, whose selection sheet must then wait.
 *
 * A Tab's reader lives outside the routes on native (WorkspaceReader), where focus says nothing:
 * any route open but the workspace's own and reading mode's covers it. A reader opened as a page
 * (`/bible-view`, `/bible/…`) is a route itself: it is covered once it loses the focus. On iOS that
 * page is a form sheet, which presents its own sheets over itself.
 */
export const isReaderCoveredByRoute = ({
  isFormSheet,
  isInTab,
  isScreenFocused,
  pathname,
}: {
  isFormSheet?: boolean
  isInTab?: boolean
  isScreenFocused: boolean
  pathname: string
}): boolean => {
  if (isFormSheet) return false
  if (!isInTab) return !isScreenFocused
  return pathname !== '/' && pathname !== '/reading'
}
