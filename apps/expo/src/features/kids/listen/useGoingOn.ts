import { useEffect, useRef } from 'react'

import type { ListeningStatus } from './player'

/** How a story opens to be told: beside its pages, or by the storyteller at the front. */
export type Telling = 'told' | 'teller'

/**
 * How another story opens after this one: a child who was listening hears it at once, as this one
 * was heard. Who stopped the voice goes on reading.
 */
export const useGoingOn = (status: ListeningStatus, immersed: boolean) => {
  const hearing = useRef(false)
  const front = useRef(false)
  useEffect(() => {
    if (status === 'loading' || status === 'playing') {
      hearing.current = true
      front.current = immersed
    } else if (status === 'idle' || status === 'failed') hearing.current = false
  }, [status, immersed])
  return {
    /** The listener stopped the voice: it does not stop by itself when a page turns or a call comes. */
    stopped: () => {
      hearing.current = false
    },
    telling: (): Telling | undefined =>
      hearing.current ? (front.current ? 'teller' : 'told') : undefined,
  }
}
