import { useLayoutEffect, useRef } from 'react'
import type { ScrollView } from 'react-native'

/**
 * A page's scroll, and what to give its view. Brings a page's words back to their top once it is no longer the one read. The section closes
 * under a finger pulling down only from the top, and all the pages of a story share that measure:
 * one left half read would keep the next from closing.
 */
export const usePageTop = (shown: boolean) => {
  const scroll = useRef<ScrollView | null>(null)
  // Before the page goes, for the one that goes with its story.
  useLayoutEffect(() => {
    const page = scroll.current
    if (shown) return () => page?.scrollTo({ y: 0, animated: false })
  }, [shown])
  // A function, because the library's scroll view types its ref too narrowly for an object.
  const attach = (view: ScrollView | null) => {
    scroll.current = view
  }
  return { scroll, attach }
}
