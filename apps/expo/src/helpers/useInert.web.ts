import { useEffect, useRef } from 'react'

/** Leaves what is hidden, but still on the page, out of the Tab key's way. */
export const useInert = (hidden: boolean) => {
  const ref = useRef<null>(null)
  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null
    if (node) node.inert = hidden
  }, [hidden])
  return ref
}
