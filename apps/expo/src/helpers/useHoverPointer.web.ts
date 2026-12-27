import { useEffect, useState } from 'react'

/** A pointer that hovers: a mouse or a trackpad, not a finger. */
export const useHoverPointer = () => {
  const [hover, setHover] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches
  )
  useEffect(() => {
    const query = window.matchMedia('(hover: hover)')
    const update = () => setHover(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return hover
}
