import { makeImageFromView, SkiaPictureView, type SkPicture } from '@shopify/react-native-skia'
import { useEffect, useImperativeHandle, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { emptyPicture, recordScene, type ReaderCapture } from '~features/bible/pageCurl/drawCurl'

import type { CurlSurfaceProps } from './types'

export type PageCapture = ReaderCapture

/** Whether a page can curl here: always, on iOS and Android. */
export const canCurl = () => true

/** Draws the turning page with Skia, as the Bible reader does (BookPageCurl). */
const CurlSurface = ({ ref, book, paper }: CurlSurfaceProps<PageCapture>) => {
  const [picture, setPicture] = useState<SkPicture | null>(null)

  useImperativeHandle(ref, () => ({
    capture: async (view, width) => {
      const image = await makeImageFromView({ current: view })
      if (!image) throw new Error('KIDS_BOOK_CAPTURE_FAILED')
      return { image, scale: image.width() / width }
    },
    // Freed once the canvas has let go of the last picture drawing it.
    release: ({ image }) => void setTimeout(() => image.dispose(), 500),
    draw: scene => setPicture(scene && recordScene(scene, book, [0, 0, 0, 1], paper)),
  }))

  // The view holds on to the picture it draws, so the previous one can go once this one shows.
  useEffect(() => () => picture?.dispose(), [picture])

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SkiaPictureView picture={picture ?? emptyPicture()} style={StyleSheet.absoluteFill} />
    </View>
  )
}

export default CurlSurface
