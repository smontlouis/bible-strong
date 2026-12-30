import { useRef } from 'react'

/** A phone has no key that goes from one button to the next: what is hidden there says so itself. */
export const useInert = (_hidden: boolean) => useRef<null>(null)
