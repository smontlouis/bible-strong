import { useEffect } from 'react'
import { updateButtonTitle } from './buttonTitle.web'

/** Gives every button without a text a tooltip, read again each time the pointer comes over it. */
export default function ButtonTitles() {
  useEffect(() => {
    const onPointerOver = (event: PointerEvent) => updateButtonTitle(event.target)
    document.addEventListener('pointerover', onPointerOver, { capture: true, passive: true })
    return () => document.removeEventListener('pointerover', onPointerOver, true)
  }, [])
  return null
}
