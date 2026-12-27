import {
  Canvas,
  PaintStyle,
  Picture,
  rect,
  rrect,
  Skia,
  type SkPaint,
} from '@shopify/react-native-skia'
import { PixelRatio, View } from 'react-native'

import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'
import { baselineAt, useJourneyTypefaces } from './journeyFont'
import { MONTH_LABEL_SIZE, type YearGridLayout } from './yearGridLayout'
import { useSkiaRedrawKey } from './useSkiaRedrawKey'

/** A day's square: filled with its colour, or only outlined by it. */
export type YearDayLook = { color?: string; outlined?: boolean }

/** The line of an outlined day. */
export const DAY_OUTLINE = 1

export type YearGridProps = {
  layout: YearGridLayout
  /** Each day's look, by month then day, as the layout lists them. */
  looks: YearDayLook[][]
  /** The months' short names, and what the screen reader says of the year and of each month. */
  labels: string[]
  labelColor: string
  radius: number
  accessibilityLabel: string
  monthLabels: string[]
}

/**
 * The year of « Série » on a phone: every day and the months' names in one recorded picture, the
 * squares on the screen's pixels so they stay as crisp as views. The screen reader hears the year,
 * and a line per month when it is on.
 */
const YearGrid = ({
  layout,
  looks,
  labels,
  labelColor,
  radius,
  accessibilityLabel,
  monthLabels,
}: YearGridProps) => {
  const typefaces = useJourneyTypefaces()
  // Drawn again once the screen has arrived: see useSkiaRedrawKey.
  const redrawKey = useSkiaRedrawKey()
  const screenReader = useScreenReaderEnabled()
  const { width, height, cell } = layout

  const scale = PixelRatio.get()
  const snap = (value: number) => Math.round(value * scale) / scale
  const recorder = Skia.PictureRecorder()
  const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height))
  const paints = new Map<string, SkPaint>()
  const paintOf = (color: string, outlined = false) => {
    const key = outlined ? `${color}|outlined` : color
    let paint = paints.get(key)
    if (!paint) {
      paint = Skia.Paint()
      paint.setColor(Skia.Color(color))
      paint.setAntiAlias(true)
      if (outlined) {
        paint.setStyle(PaintStyle.Stroke)
        paint.setStrokeWidth(DAY_OUTLINE)
      }
      paints.set(key, paint)
    }
    return paint
  }
  layout.months.forEach((month, row) => {
    month.days.forEach((day, index) => {
      const left = snap(day.x)
      const top = snap(day.y)
      const { color = labelColor, outlined } = looks[row]?.[index] ?? {}
      // The outline is drawn inside the square.
      const inset = outlined ? DAY_OUTLINE / 2 : 0
      canvas.drawRRect(
        rrect(
          rect(
            left + inset,
            top + inset,
            snap(day.x + cell) - left - 2 * inset,
            snap(day.y + cell) - top - 2 * inset
          ),
          radius,
          radius
        ),
        paintOf(color, outlined)
      )
    })
  })
  if (typefaces) {
    const font = Skia.Font(typefaces.regular, MONTH_LABEL_SIZE)
    font.setSubpixel(true)
    const paint = paintOf(labelColor)
    layout.months.forEach((month, row) => {
      const label = labels[row]
      if (label) canvas.drawText(label, 0, baselineAt(font, month.top + cell / 2), paint, font)
    })
  }
  const picture = recorder.finishRecordingAsPicture()

  return (
    <View
      style={{ width, height }}
      accessible={!screenReader}
      accessibilityLabel={accessibilityLabel}
    >
      <Canvas key={redrawKey} style={{ width, height }} pointerEvents="none">
        <Picture picture={picture} />
      </Canvas>
      {screenReader &&
        layout.months.map((month, row) => (
          <View
            key={month.month}
            accessible
            accessibilityLabel={monthLabels[row]}
            style={{ position: 'absolute', left: 0, right: 0, top: month.top, height: cell }}
          />
        ))}
    </View>
  )
}

export default YearGrid
