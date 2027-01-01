import { useEffect, useEffectEvent } from 'react'

/** Shows the hand over what can be dragged, where no element of its own could carry it. */
export const useGrabCursor = (
  isEnabled: boolean,
  isOn: (event: PointerEvent) => boolean,
  /** The texts the pointer is read over. */
  selector: string
) => {
  const isOnWords = useEffectEvent(isOn)

  useEffect(() => {
    if (!isEnabled) return
    const style = document.createElement('style')
    style.textContent = `${selector} { cursor: grab !important }`
    document.head.append(style)
    style.disabled = true
    const onMove = (event: PointerEvent) => {
      const isShown = isOnWords(event)
      if (style.disabled === isShown) style.disabled = !isShown
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      style.remove()
    }
  }, [isEnabled, selector])
}
