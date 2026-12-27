import type { Ref } from 'react'
import type { View } from 'react-native'

import type { CurlBookScene } from '~features/bible/pageCurl/curlBook'
import type { Rgba } from '~features/bible/pageCurl/vendor/geometry/mesh'

/** Where a turning page is drawn, `C` being a picture of the open book. */
export type CurlSurfaceHandle<C> = {
  /** A picture of `view`, `width` points wide, with everything it shows loaded. */
  capture: (view: View, width: number) => Promise<C>
  release: (capture: C) => void
  /** Draws a frame of the turn over the book; null clears it. */
  draw: (scene: CurlBookScene<C> | null) => void
}

export type CurlSurfaceProps<C> = {
  ref: Ref<CurlSurfaceHandle<C>>
  /** The open book within the surface, in points. */
  book: { x: number; y: number; width: number; height: number }
  paper: Rgba
}
