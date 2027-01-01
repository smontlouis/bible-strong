/** How long a press lasts, down to the route it opens. */
const PRESS_MS = 1000

let pressedAt = -Infinity

if (typeof window !== 'undefined') {
  const watch = (event: PointerEvent | MouseEvent | KeyboardEvent) => {
    if (event instanceof KeyboardEvent && event.key !== 'Enter') return
    pressedAt = event.metaKey || event.ctrlKey ? performance.now() : -Infinity
  }
  for (const type of ['pointerdown', 'click', 'keydown'] as const) {
    window.addEventListener(type, watch, true)
  }
}

/** The link being followed was pressed with ⌘ or Ctrl: it opens in a Tab behind, as in a browser. */
export const isNewTabPress = () => performance.now() - pressedAt < PRESS_MS
