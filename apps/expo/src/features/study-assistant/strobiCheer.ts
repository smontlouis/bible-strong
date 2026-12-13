import { useAtomValue } from 'jotai'
import { atom } from 'jotai/vanilla'
import { useEffect, useState } from 'react'

/**
 * When something in the app asked Strobi to cheer (a step of « Mon parcours » announced): the time
 * of the ask, 0 before any. The bubble, if it is on the screen, hops and celebrates once.
 */
export const strobiCheerAtom = atom(0)

/** An ask older than this was made before the bubble was there to see it. */
export const STROBI_CHEER_FRESH_MS = 1500

/** How long Strobi celebrates, about one round of its animation. */
const STROBI_CELEBRATE_MS = 2400

/**
 * The cheer the bubble answers: the time of the last fresh ask (0 for none), and whether Strobi
 * is still celebrating it.
 */
export function useStrobiCheer() {
  const asked = useAtomValue(strobiCheerAtom)
  const [cheering, setCheering] = useState(false)
  const fresh = asked > 0 && Date.now() - asked < STROBI_CHEER_FRESH_MS
  useEffect(() => {
    if (!fresh) return
    setCheering(true)
    const timer = setTimeout(() => setCheering(false), STROBI_CELEBRATE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked])
  return { cheer: fresh ? asked : 0, cheering }
}
