/** What a Study refers to opens when pressed: as it is read, or with a mouse as it is written. */
export const opensOnPress = (node: HTMLElement) => {
  const container = node.closest('.ql-container')
  if (container?.classList.contains('ql-disabled')) return true
  if (!container?.hasAttribute('data-writes-directly')) return false
  // Words drawn across a link are being selected
  return window.getSelection()?.isCollapsed !== false
}
