import { useEffect, useRef } from 'react'

/** Leaves what is hidden, but still on the page, out of the Tab key's way. */
export const setInert = (view: unknown, hidden: boolean) => {
  if (view instanceof HTMLElement) view.inert = hidden
}

export const useInert = (hidden: boolean) => {
  const ref = useRef<null>(null)
  useEffect(() => setInert(ref.current, hidden), [hidden])
  return ref
}
