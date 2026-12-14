import { Canvas, Path, rect, rrect, Skia, type SkPathBuilder } from '@shopify/react-native-skia'
import { useMemo } from 'react'
import { PixelRatio } from 'react-native'

import { useSkiaRedrawKey } from './useSkiaRedrawKey'

/** A rounded square or bar to draw, in points within its canvas. */
export type Mark = {
  x: number
  y: number
  width: number
  height: number
  radius: number
  color: string
}

/**
 * Many small rounded marks (the bars of the Bible, the days of a year) drawn as one picture: a
 * path per colour, in the order the colours first appear, instead of a native view per mark. The
 * Web draws them as views (MarkShapes.web.tsx), Skia being for phones; Ma Bible's squares use them
 * there too.
 */
export const MarkShapes = ({
  width,
  height,
  marks,
}: {
  width: number
  height: number
  marks: Mark[]
}) => {
  const paths = useMemo(() => {
    // Edges on the screen's pixels, as the layout puts views, so they stay as crisp.
    const scale = PixelRatio.get()
    const snap = (value: number) => Math.round(value * scale) / scale
    const byColor = new Map<string, SkPathBuilder>()
    for (const mark of marks) {
      const left = snap(mark.x)
      const top = snap(mark.y)
      let path = byColor.get(mark.color)
      if (!path) {
        path = Skia.PathBuilder.Make()
        byColor.set(mark.color, path)
      }
      path.addRRect(
        rrect(
          rect(left, top, snap(mark.x + mark.width) - left, snap(mark.y + mark.height) - top),
          mark.radius,
          mark.radius
        )
      )
    }
    return [...byColor].map(([color, builder]) => [color, builder.detach()] as const)
  }, [marks])

  // Drawn again once the screen has arrived: see useSkiaRedrawKey.
  const redrawKey = useSkiaRedrawKey()

  return (
    <Canvas key={redrawKey} style={{ width, height }} pointerEvents="none">
      {paths.map(([color, path]) => (
        <Path key={color} path={path} color={color} />
      ))}
    </Canvas>
  )
}
