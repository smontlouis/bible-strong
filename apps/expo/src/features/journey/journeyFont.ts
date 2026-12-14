// The interface face, Pulp Display, for what « Mon parcours » writes with Skia (Ma Bible's names,
// counts and chapter numbers): its regular and semibold weights. Loaded once for the run of the
// app: Skia keeps no font cache.

import { type SkFont, Skia, type SkTypeface } from '@shopify/react-native-skia'
import { useEffect, useState } from 'react'
import { Image } from 'react-native'

export type JourneyTypefaces = { regular: SkTypeface; semibold: SkTypeface }

let typefaces: JourneyTypefaces | undefined
let loading: Promise<JourneyTypefaces | undefined> | undefined

const load = (asset: number) =>
  Skia.Data.fromURI(Image.resolveAssetSource(asset).uri).then(
    data => Skia.Typeface.MakeFreeTypeFaceFromData(data) ?? undefined
  )

export const loadJourneyTypefaces = () => {
  loading ??= Promise.all([
    load(require('~assets/fonts/PulpDisplay-Regular.ttf')),
    load(require('~assets/fonts/PulpDisplay-SemiBold.ttf')),
  ])
    .then(([regular, semibold]) => {
      typefaces = regular && semibold ? { regular, semibold } : undefined
      if (!typefaces) loading = undefined
      return typefaces
    })
    .catch(() => {
      loading = undefined
      return undefined
    })
  return loading
}

/** The faces, or null while they load (the first time only). */
export const useJourneyTypefaces = () => {
  const [loaded, setLoaded] = useState(typefaces)
  useEffect(() => {
    if (typefaces) return
    let live = true
    void loadJourneyTypefaces().then(faces => {
      if (live && faces) setLoaded(faces)
    })
    return () => {
      live = false
    }
  }, [])
  return typefaces ?? loaded ?? null
}

/**
 * Skia reads Pulp Display's ascent and descent from other tables than iOS does: centred by them,
 * its letters sit this share of their size lower than the app's text views put them (measured on
 * the names of Ma Bible, 12 points: 2 pixels at 3×).
 */
const TEXT_RAISE = 0.0555

/** The baseline that centres a line of the font on `middle`, as the text views of the app do. */
export const baselineAt = (font: SkFont, middle: number) => {
  const { ascent, descent } = font.getMetrics()
  return middle - (ascent + descent) / 2 - TEXT_RAISE * font.getSize()
}
