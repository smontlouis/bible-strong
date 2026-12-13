import {
  Canvas,
  PaintStyle,
  Picture,
  RoundedRect,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkCanvas,
  type SkFont,
} from '@shopify/react-native-skia'
import { useRef } from 'react'
import { PixelRatio, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useDerivedValue, useSharedValue } from 'react-native-reanimated'

import {
  BibleMapFrame,
  type BibleMapGridProps,
  BibleMapTargets,
  CELL_RADIUS,
  type MapColors,
  type MapBookText,
  TILE_RADIUS,
  useScreenReaderEnabled,
} from './BibleMapParts'
import {
  type BibleMapLayout,
  type Box,
  CELL,
  hitBibleMap,
  LABEL_LINE,
  OPEN_HEADER,
  ROW_PADDING,
} from './bibleMapLayout'
import { type JourneyTypefaces, useJourneyTypefaces } from './journeyFont'

/** A press fades what is pressed to 70 %, as a pressed button of the app does. */
const PRESSED_VEIL = 0.3
/** The finger may slide this far and still tap; more, and the page scrolls. */
const TAP_SLOP = 10
/** The chevron of an opened book, as wide as the icon the Web shows. */
const CHEVRON = 14
const CHEVRON_GAP = 4

const advance = (font: SkFont, text: string) =>
  font.getGlyphWidths(font.getGlyphIDs(text)).reduce((sum, width) => sum + width, 0)

/**
 * Skia reads Pulp Display's ascent and descent from other tables than iOS does: centred by them,
 * its letters sit this share of their size lower than the app's text views put them (measured on
 * the names of Ma Bible, 12 points: 2 pixels at 3×).
 */
const TEXT_RAISE = 0.0555

/** The baseline that centres a line of the font on `middle`, as the text views of the app do. */
const baselineAt = (font: SkFont, middle: number) => {
  const { ascent, descent } = font.getMetrics()
  return middle - (ascent + descent) / 2 - TEXT_RAISE * font.getSize()
}

/**
 * Records the whole grid as one picture: every square of the closed books, the names, the opened
 * book's line and its numbered chapters, the rules. Recorded again when a book opens or the data
 * change; between, the canvas only replays it.
 */
const recordMap = (
  layout: BibleMapLayout,
  books: Record<number, MapBookText>,
  colors: MapColors,
  typefaces: JourneyTypefaces | null
) => {
  // Edges on the screen's pixels, as the layout puts views, so they stay as crisp.
  const scale = PixelRatio.get()
  const snap = (value: number) => Math.round(value * scale) / scale
  const paintOf = (color: string) => {
    const paint = Skia.Paint()
    paint.setColor(Skia.Color(color))
    paint.setAntiAlias(true)
    return paint
  }
  const paints = {
    read: paintOf(colors.read),
    unread: paintOf(colors.unread),
    unreadNumber: paintOf(colors.unreadNumber),
    reverse: paintOf(colors.reverse),
    text: paintOf(colors.text),
    grey: paintOf(colors.grey),
    separator: paintOf(colors.separator),
  }
  const fontOf = (typeface: JourneyTypefaces[keyof JourneyTypefaces], size: number) => {
    const font = Skia.Font(typeface, size)
    font.setSubpixel(true)
    return font
  }
  const fonts = typefaces && {
    name: fontOf(typefaces.semibold, 14),
    label: fontOf(typefaces.semibold, 12),
    count: fontOf(typefaces.regular, 12),
    number: fontOf(typefaces.semibold, 11),
  }
  const roundedRect = (canvas: SkCanvas, box: Box, radius: number, paint: typeof paints.read) => {
    const left = snap(box.x)
    const top = snap(box.y)
    canvas.drawRRect(
      Skia.RRectXY(
        Skia.XYWHRect(left, top, snap(box.x + box.width) - left, snap(box.y + box.height) - top),
        radius,
        radius
      ),
      paint
    )
  }

  const recorder = Skia.PictureRecorder()
  const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, layout.width, layout.height))
  for (const square of layout.squares) {
    roundedRect(
      canvas,
      { x: square.x, y: square.y, width: CELL, height: CELL },
      CELL_RADIUS,
      square.read ? paints.read : paints.unread
    )
  }
  for (const rule of layout.rules) {
    canvas.drawRect(
      Skia.XYWHRect(snap(rule.x), snap(rule.y), rule.width, rule.height),
      paints.separator
    )
  }
  for (const section of layout.sections) {
    for (const line of section.lines) {
      const text = books[line.book.id]
      // The squares first: the very first time, the letters follow once the face is read.
      if (!text || !fonts) {
        if (line.open)
          for (const tile of line.tiles) {
            roundedRect(canvas, tile, TILE_RADIUS, tile.read ? paints.read : paints.unread)
          }
        continue
      }
      if (!line.open) {
        // The name's line is LABEL_LINE tall, set 1 above the squares: its middle is theirs.
        const middle = line.labelTop - (LABEL_LINE - CELL) / 2 + LABEL_LINE / 2
        canvas.drawText(
          text.abbreviation,
          ROW_PADDING,
          baselineAt(fonts.label, middle),
          text.finished ? paints.text : paints.grey,
          fonts.label
        )
        continue
      }
      // The opened book's line: 8 above, 6 below, its name left, its count and chevron right.
      const middle = line.labelTop + 8 + (OPEN_HEADER - 8 - 6) / 2
      canvas.drawText(
        text.name,
        ROW_PADDING,
        baselineAt(fonts.name, middle),
        paints.text,
        fonts.name
      )
      const chevronRight = layout.width - ROW_PADDING
      const chevron = Skia.PathBuilder.Make()
      // Feather's chevron-up, its 24-unit box set in CHEVRON points.
      const unit = CHEVRON / 24
      const left = chevronRight - CHEVRON
      const top = middle - CHEVRON / 2
      chevron.moveTo(left + 18 * unit, top + 15 * unit)
      chevron.lineTo(left + 12 * unit, top + 9 * unit)
      chevron.lineTo(left + 6 * unit, top + 15 * unit)
      const stroke = paintOf(colors.grey)
      stroke.setStyle(PaintStyle.Stroke)
      stroke.setStrokeWidth(2 * unit)
      stroke.setStrokeCap(StrokeCap.Round)
      stroke.setStrokeJoin(StrokeJoin.Round)
      canvas.drawPath(chevron.detach(), stroke)
      canvas.drawText(
        text.count,
        left - CHEVRON_GAP - advance(fonts.count, text.count),
        baselineAt(fonts.count, middle),
        paints.grey,
        fonts.count
      )
      for (const tile of line.tiles) {
        roundedRect(canvas, tile, TILE_RADIUS, tile.read ? paints.read : paints.unread)
        const number = String(tile.chapter)
        canvas.drawText(
          number,
          tile.x + (tile.width - advance(fonts.number, number)) / 2,
          baselineAt(fonts.number, tile.y + tile.height / 2),
          tile.read ? paints.reverse : paints.unreadNumber,
          fonts.number
        )
      }
    }
  }
  return recorder.finishRecordingAsPicture()
}

/**
 * Ma Bible's grid on a phone: both Testaments in one canvas, replaying one recorded picture, and
 * one tap gesture that finds the book or the chapter under the finger. The screen reader gets a
 * button per book and per chapter of the opened book, laid over the picture.
 */
const BibleMapGrid = ({
  layout,
  titles,
  books,
  chapterLabel,
  colors,
  onToggle,
  onOpenChapter,
}: BibleMapGridProps) => {
  const typefaces = useJourneyTypefaces()
  const screenReader = useScreenReaderEnabled()
  const picture = recordMap(layout, books, colors, typefaces)

  // What the finger rests on: faded while pressed, opened when lifted.
  const pressed = useRef<ReturnType<typeof hitBibleMap>>(undefined)
  const veil = useSharedValue({ x: 0, y: 0, width: 0, height: 0, r: 0 })
  const veilRect = useDerivedValue(() => {
    const { x, y, width, height, r } = veil.get()
    return Skia.RRectXY(Skia.XYWHRect(x, y, width, height), r, r)
  })
  const tap = Gesture.Tap()
    .runOnJS(true)
    .maxDistance(TAP_SLOP)
    .maxDuration(60_000)
    .onBegin(event => {
      const hit = hitBibleMap(layout, event.x, event.y)
      pressed.current = hit
      if (!hit) return
      const r = hit.kind === 'chapter' ? TILE_RADIUS : 0
      veil.set({ ...hit.box, r })
    })
    .onEnd((_, success) => {
      const hit = pressed.current
      if (!success || !hit) return
      if (hit.kind === 'chapter') onOpenChapter(hit.book, hit.chapter)
      else onToggle(hit.book)
    })
    .onFinalize(() => {
      pressed.current = undefined
      veil.set({ x: 0, y: 0, width: 0, height: 0, r: 0 })
    })

  return (
    <BibleMapFrame layout={layout} titles={titles}>
      <GestureDetector gesture={tap}>
        <View
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Canvas style={{ width: layout.width, height: layout.height }}>
            <Picture picture={picture} />
            <RoundedRect rect={veilRect} color={colors.surface} opacity={PRESSED_VEIL} />
          </Canvas>
        </View>
      </GestureDetector>
      {screenReader && (
        <BibleMapTargets
          layout={layout}
          books={books}
          chapterLabel={chapterLabel}
          onToggle={onToggle}
          onOpenChapter={onOpenChapter}
        />
      )}
    </BibleMapFrame>
  )
}

export default BibleMapGrid
