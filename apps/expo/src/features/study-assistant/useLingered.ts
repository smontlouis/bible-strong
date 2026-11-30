import { useEffect, useState } from 'react'

/** How long the reader stays on a passage before what Strobi wrote for it is looked for. */
export const LINGER_MS = 1200

/**
 * Whether `key` has stayed the same for `delayMs`: a reader who lingers on a passage, not one
 * running through verses. Undefined never lingers.
 */
export function useLingered(key: string | undefined, delayMs = LINGER_MS) {
  const [lingered, setLingered] = useState<string | undefined>(undefined)
  useEffect(() => {
    if (key === undefined) return
    const timer = setTimeout(() => setLingered(key), delayMs)
    return () => clearTimeout(timer)
  }, [key, delayMs])
  return key !== undefined && lingered === key
}
