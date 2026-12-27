import { useEffect } from 'react'
import { Platform } from 'react-native'

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

/**
 * The keys a page answers to in a browser, by their `KeyboardEvent.key`. A field being written in
 * and the shortcuts of the system or the app keep theirs. Of two pages that listen, the one that
 * comes last answers.
 */
export const useWebKeys = (keys: Record<string, () => void>, active = true) => {
  useEffect(() => {
    if (Platform.OS !== 'web' || !active) return
    const onKey = (event: KeyboardEvent) => {
      const action = keys[event.key]
      if (!action || event.defaultPrevented) return
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return
      event.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}
