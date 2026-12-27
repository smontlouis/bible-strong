import {
  Canvas,
  mixColors,
  PaintStyle,
  Picture,
  RoundedRect,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkCanvas,
  type SkFont,
  type SkPath,
  type SkPicture,
} from '@shopify/react-native-skia'
import { useLayoutEffect, useRef, useState } from 'react'
import { PixelRatio, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated'
import { scheduleOnUI } from 'react-native-worklets'

import {
  BibleMapFrame,
  type BibleMapGridProps,
  BibleMapTargets,
  fillOf,
  numberColorOf,
  OpenBookAction,
  radiusOf,
  RING,
  RING_GAP,
  type FrameScene,
  frameScene,
  type MapColors,
  type MapBookText,
} from './BibleMapParts'
import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'
import { useSkiaRedrawKey } from './useSkiaRedrawKey'
import {
  type BibleMapLayout,
  type BookLine,
  type Box,
  CELL,
  type ChapterReading,
  hitBibleMap,
  OPEN_HEADER,
  ROW_PADDING,
  sameBooks,
} from './bibleMapLayout'
import {
  type BookMotion,
  clamp01,
  lerp,
  lettersOf,
  type MapMotion,
  morphName,
  type NameMorph,
  planMotion,
  waveProgress,
} from './bibleMapMotion'
import { baselineAt, type JourneyTypefaces, useJourneyTypefaces } from './journeyFont'

/** A press fades what is pressed to 70 %, as a pressed button of the app does. */
const PRESSED_VEIL = 0.3
/** The finger may slide this far and still tap; more, and the page scrolls. */
const TAP_SLOP = 10
/** The chevron of an opened book, as wide as the icon the Web shows. */
const CHEVRON = 14
const CHEVRON_GAP = 4
/**
 * A book opens on a spring without bounce: most of the way in about 450 ms, the last pixels after
 * (Reanimated's duration is the perceived one). With « Reduce motion » on, it opens at once.
 */
const OPENING = { duration: 600, dampingRatio: 1 }

const NAME_SIZE = 14
const LABEL_SIZE = 12

const advance = (font: SkFont, text: string) =>
  font.getGlyphWidths(font.getGlyphIDs(text)).reduce((sum, width) => sum + width, 0)

/** A closed book's name is centred on its first line of squares. */
const labelMiddle = (line: BookLine) => line.labelTop + (line.squares[0]?.size ?? CELL) / 2
/** The opened book's line: 8 above, 6 below, its name left, its count and chevron right. */
const headerMiddle = (line: BookLine) => line.labelTop + 8 + (OPEN_HEADER - 8 - 6) / 2

type Fonts = { name: SkFont; label: SkFont; count: SkFont; number: SkFont }

const fontsOf = (typefaces: JourneyTypefaces | null): Fonts | null => {
  if (!typefaces) return null
  const fontOf = (typeface: JourneyTypefaces[keyof JourneyTypefaces], size: number) => {
    const font = Skia.Font(typeface, size)
    font.setSubpixel(true)
    return font
  }
  return {
    name: fontOf(typefaces.semibold, NAME_SIZE),
    label: fontOf(typefaces.semibold, LABEL_SIZE),
    count: fontOf(typefaces.regular, 12),
    number: fontOf(typefaces.semibold, 11),
  }
}

/** Feather's chevron-up, its 24-unit box set in CHEVRON points, right of the opened book's line. */
const chevronPath = (right: number, middle: number) => {
  const unit = CHEVRON / 24
  const left = right - CHEVRON
  const top = middle - CHEVRON / 2
  const path = Skia.PathBuilder.Make()
  path.moveTo(left + 18 * unit, top + 15 * unit)
  path.lineTo(left + 12 * unit, top + 9 * unit)
  path.lineTo(left + 6 * unit, top + 15 * unit)
  return path.detach()
}

const paintOf = (color: string) => {
  const paint = Skia.Paint()
  paint.setColor(Skia.Color(color))
  paint.setAntiAlias(true)
  return paint
}

/** A line of a marked chapter's ring, `from` the tile's edge and `line` wide, rounded with it. */
const ringOf = ({ x, y }: { x: number; y: number }, size: number, from: number, line: number) => {
  'worklet'
  const inset = from + line / 2
  const side = size - 2 * inset
  const radius = Math.max(0, radiusOf(size) - inset)
  return Skia.RRectXY(Skia.XYWHRect(x + inset, y + inset, side, side), radius, radius)
}

const ringPaint = (color: string, line: number) => {
  const paint = paintOf(color)
  paint.setStyle(PaintStyle.Stroke)
  paint.setStrokeWidth(line)
  return paint
}

const chevronPaint = (color: string) => {
  const paint = paintOf(color)
  paint.setStyle(PaintStyle.Stroke)
  paint.setStrokeWidth((2 * CHEVRON) / 24)
  paint.setStrokeCap(StrokeCap.Round)
  paint.setStrokeJoin(StrokeJoin.Round)
  return paint
}

/**
 * Records books' lines as one picture: a closed book's squares and short name, the opened book's
 * line, its numbered chapters and its rules. Recorded again when a book opens or the data change;
 * between, the canvas only replays it.
 */
const recordLines = (
  { width, height }: { width: number; height: number },
  lines: BookLine[],
  books: Record<number, MapBookText>,
  colors: MapColors,
  fonts: Fonts | null
) => {
  // Edges on the screen's pixels, as the layout puts views, so they stay as crisp.
  const scale = PixelRatio.get()
  const snap = (value: number) => Math.round(value * scale) / scale
  const paints = {
    read: paintOf(colors.read),
    elsewhere: paintOf(colors.elsewhere),
    unread: paintOf(colors.unread),
    unreadNumber: paintOf(colors.unreadNumber),
    reverse: paintOf(colors.reverse),
    ring: ringPaint(colors.read, RING),
    ringGap: ringPaint(colors.reverse, RING_GAP),
    text: paintOf(colors.text),
    grey: paintOf(colors.grey),
    separator: paintOf(colors.separator),
  }
  const roundedRect = (canvas: SkCanvas, box: Box, radius: number, reading: ChapterReading) => {
    const left = snap(box.x)
    const top = snap(box.y)
    canvas.drawRRect(
      Skia.RRectXY(
        Skia.XYWHRect(left, top, snap(box.x + box.width) - left, snap(box.y + box.height) - top),
        radius,
        radius
      ),
      reading.read ? paints.read : reading.elsewhere ? paints.elsewhere : paints.unread
    )
  }

  const recorder = Skia.PictureRecorder()
  const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height))
  for (const line of lines) {
    for (const square of line.squares) {
      roundedRect(
        canvas,
        { x: square.x, y: square.y, width: square.size, height: square.size },
        radiusOf(square.size),
        square
      )
    }
    for (const rule of line.rules) {
      canvas.drawRect(
        Skia.XYWHRect(snap(rule.x), snap(rule.y), rule.width, rule.height),
        paints.separator
      )
    }
    const text = books[line.book.id]
    // The squares first: the very first time, the letters follow once the face is read.
    if (!text || !fonts) {
      for (const tile of line.tiles) roundedRect(canvas, tile, radiusOf(tile.width), tile)
      continue
    }
    if (!line.open) {
      canvas.drawText(
        text.abbreviation,
        ROW_PADDING,
        baselineAt(fonts.label, labelMiddle(line)),
        text.finished ? paints.text : paints.grey,
        fonts.label
      )
      continue
    }
    const middle = headerMiddle(line)
    canvas.drawText(text.name, ROW_PADDING, baselineAt(fonts.name, middle), paints.text, fonts.name)
    const chevronRight = width - ROW_PADDING
    canvas.drawPath(chevronPath(chevronRight, middle), chevronPaint(colors.grey))
    canvas.drawText(
      text.count,
      chevronRight - CHEVRON - CHEVRON_GAP - advance(fonts.count, text.count),
      baselineAt(fonts.count, middle),
      paints.grey,
      fonts.count
    )
    for (const tile of line.tiles) {
      roundedRect(canvas, tile, radiusOf(tile.width), tile)
      const number = String(tile.chapter)
      canvas.drawText(
        number,
        tile.x + (tile.width - advance(fonts.number, number)) / 2,
        baselineAt(fonts.number, tile.y + tile.height / 2),
        tile.read ? paints.reverse : tile.elsewhere ? paints.text : paints.unreadNumber,
        fonts.number
      )
      if (tile.ringed) {
        canvas.drawRRect(ringOf(tile, tile.width, 0, RING), paints.ring)
        if (tile.read) canvas.drawRRect(ringOf(tile, tile.width, RING, RING_GAP), paints.ringGap)
      }
    }
  }
  return recorder.finishRecordingAsPicture()
}

const allLines = (layout: BibleMapLayout) => layout.sections.flatMap(section => section.lines)

/** What the UI thread draws of a book opening or closing, every frame: plain numbers and words. */
type BookDrawing = {
  opening: boolean
  cells: {
    closed: Box
    open: Box
    read: boolean
    elsewhere: boolean
    ringed: boolean
    number: string
    /** The number's width at its size, 11. */
    numberWidth: number
  }[]
  rules: { x: number; width: number; height: number; closedY: number; openY: number }[]
  /** The name and the count, once the font is read. */
  text: {
    morph: NameMorph
    closedBaseline: number
    openBaseline: number
    /** A finished book's short name is in the text's colour, the others' in grey. */
    finished: boolean
    count: string
    countX: number
    countBaseline: number
    /** How far the opened line's middle is from the closed line's: the chevron travels it. */
    closedOffset: number
    /** The number's baseline from a tile's middle. */
    numberBaseline: number
  } | null
}

const bookDrawing = (
  motion: BookMotion,
  text: MapBookText | undefined,
  width: number,
  fonts: Fonts | null
): BookDrawing => ({
  opening: motion.opening,
  cells: motion.cells.map(cell => ({
    closed: cell.closed,
    open: cell.open,
    read: cell.read,
    elsewhere: !!cell.elsewhere,
    ringed: !!cell.ringed,
    number: String(cell.chapter),
    numberWidth: fonts ? advance(fonts.number, String(cell.chapter)) : 0,
  })),
  rules: motion.rules.map(rule => ({
    x: rule.open.x,
    width: rule.open.width,
    height: rule.open.height,
    closedY: rule.closedY,
    openY: rule.open.y,
  })),
  text:
    fonts && text
      ? {
          morph: morphName(
            lettersOf(text.abbreviation, char => advance(fonts.label, char)),
            lettersOf(text.name, char => advance(fonts.name, char))
          ),
          closedBaseline: baselineAt(fonts.label, labelMiddle(motion.closed)),
          openBaseline: baselineAt(fonts.name, headerMiddle(motion.open)),
          finished: text.finished,
          count: text.count,
          countX: width - ROW_PADDING - CHEVRON - CHEVRON_GAP - advance(fonts.count, text.count),
          countBaseline: baselineAt(fonts.count, headerMiddle(motion.open)),
          closedOffset: labelMiddle(motion.closed) - headerMiddle(motion.open),
          numberBaseline: baselineAt(fonts.number, 0),
        }
      : null,
})

/** A colour faded to `alpha` of its own opacity. */
const faded = (color: string | Float32Array, alpha: number) => {
  'worklet'
  const faded = typeof color === 'string' ? Skia.Color(color) : color
  faded[3] *= alpha
  return faded
}

/** Draws one glyph run at (x, baseline), scaled from the name's font. */
const drawScaled = (
  canvas: SkCanvas,
  text: string,
  x: number,
  baseline: number,
  scale: number,
  paint: ReturnType<typeof Skia.Paint>,
  font: SkFont
) => {
  'worklet'
  canvas.save()
  canvas.translate(x, baseline)
  canvas.scale(scale, scale)
  canvas.drawText(text, 0, 0, paint, font)
  canvas.restore()
}

/**
 * A book on its way, `progress` of the way from the first layout to the second: its chapters
 * growing into tiles in a short wave (shrinking back when it closes), its rules, its short name
 * becoming its name, its count and chevron fading in.
 */
const drawBook = (
  canvas: SkCanvas,
  book: BookDrawing,
  progress: number,
  colors: MapColors,
  fonts: Fonts | null,
  chevron: SkPath
) => {
  'worklet'
  const openness = book.opening ? progress : 1 - progress
  const paint = Skia.Paint()
  paint.setAntiAlias(true)

  paint.setColor(faded(colors.separator, openness))
  for (const rule of book.rules) {
    canvas.drawRect(
      Skia.XYWHRect(rule.x, lerp(rule.closedY, rule.openY, openness), rule.width, rule.height),
      paint
    )
  }

  const count = book.cells.length
  for (let index = 0; index < count; index++) {
    const cell = book.cells[index]
    const step = waveProgress(openness, index, count)
    const x = lerp(cell.closed.x, cell.open.x, step)
    const y = lerp(cell.closed.y, cell.open.y, step)
    const size = lerp(cell.closed.width, cell.open.width, step)
    // The tile is the square drawn larger: its rounding grows with it.
    const radius = radiusOf(size)
    paint.setColor(Skia.Color(fillOf(colors, cell)))
    canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, size, size), radius, radius), paint)
    const numberAlpha = clamp01((step - 0.55) / 0.45)
    if (fonts && book.text && numberAlpha > 0) {
      paint.setColor(faded(numberColorOf(colors, cell), numberAlpha))
      const scale = size / cell.open.width
      canvas.save()
      canvas.translate(x + size / 2, y + size / 2)
      canvas.scale(scale, scale)
      canvas.drawText(
        cell.number,
        -cell.numberWidth / 2,
        book.text.numberBaseline,
        paint,
        fonts.number
      )
      canvas.restore()
    }
    if (cell.ringed && numberAlpha > 0) {
      const ring = Skia.Paint()
      ring.setAntiAlias(true)
      ring.setStyle(PaintStyle.Stroke)
      ring.setStrokeWidth(RING)
      ring.setColor(faded(colors.read, numberAlpha))
      canvas.drawRRect(ringOf({ x, y }, size, 0, RING), ring)
      if (cell.read) {
        ring.setStrokeWidth(RING_GAP)
        ring.setColor(faded(colors.reverse, numberAlpha))
        canvas.drawRRect(ringOf({ x, y }, size, RING, RING_GAP), ring)
      }
    }
  }

  const text = book.text
  if (!fonts || !text) return
  const baseline = lerp(text.closedBaseline, text.openBaseline, openness)
  const scale = lerp(LABEL_SIZE / NAME_SIZE, 1, openness)
  const shortColor = text.finished ? colors.text : colors.grey
  const glyphColor = mixColors(openness, shortColor, colors.text)
  // Letters of both glide from their place in the short name to theirs in the full one, ahead of
  // the rest, so the others come into the gaps they leave: in a short wave, sliding from the left.
  // The short name's own letters go.
  const glide = 1 - (1 - clamp01(openness / 0.7)) ** 2
  for (const letter of text.morph.moving) {
    const x = ROW_PADDING + lerp(letter.fromX, letter.toX, glide)
    if (letter.from === letter.to) {
      paint.setColor(glyphColor.slice())
      drawScaled(canvas, letter.to, x, baseline, scale, paint, fonts.name)
    } else {
      paint.setColor(faded(glyphColor.slice(), 1 - glide))
      drawScaled(canvas, letter.from, x, baseline, scale, paint, fonts.name)
      paint.setColor(faded(glyphColor.slice(), glide))
      drawScaled(canvas, letter.to, x, baseline, scale, paint, fonts.name)
    }
  }
  const entering = text.morph.entering.length
  for (const letter of text.morph.entering) {
    const delay = entering > 1 ? (0.25 * letter.order) / (entering - 1) : 0
    const alpha = clamp01((openness - 0.3 - delay) / 0.45)
    if (alpha <= 0) continue
    paint.setColor(faded(glyphColor.slice(), alpha))
    drawScaled(
      canvas,
      letter.char,
      ROW_PADDING + letter.x - 5 * (1 - alpha),
      baseline,
      scale,
      paint,
      fonts.name
    )
  }
  for (const letter of text.morph.leaving) {
    const alpha = 1 - clamp01(openness / 0.35)
    if (alpha <= 0) continue
    paint.setColor(faded(shortColor, alpha))
    drawScaled(canvas, letter.char, ROW_PADDING + letter.x, baseline, scale, paint, fonts.name)
  }

  const headerAlpha = clamp01((openness - 0.45) / 0.55)
  if (headerAlpha <= 0) return
  const offset = (1 - openness) * text.closedOffset
  paint.setColor(faded(colors.grey, headerAlpha))
  canvas.drawText(text.count, text.countX, text.countBaseline + offset, paint, fonts.count)
  const stroke = Skia.Paint()
  stroke.setAntiAlias(true)
  stroke.setStyle(PaintStyle.Stroke)
  stroke.setStrokeWidth((2 * CHEVRON) / 24)
  stroke.setStrokeCap(StrokeCap.Round)
  stroke.setStrokeJoin(StrokeJoin.Round)
  stroke.setColor(faded(colors.grey, headerAlpha))
  canvas.save()
  canvas.translate(0, offset)
  canvas.drawPath(chevron, stroke)
  canvas.restore()
}

/**
 * All the UI thread draws: the settled picture, or, while a book moves, the books that stay closed
 * as pictures to push and the moving books as numbers to draw each frame. Handed over in one
 * shared value with the start of the move, so the drawing never waits for React's next effects.
 */
type Scene = {
  width: number
  height: number
  frame: FrameScene
  base: SkPicture | null
  groups: { picture: SkPicture; shift: number }[]
  books: BookDrawing[]
  chevrons: SkPath[]
}

/** A move to play: its plan, and whether it plays the last one backwards. */
type Moving = { id: number; motion: MapMotion; reverse: boolean }

/**
 * Ma Bible's grid on a phone: both Testaments in one canvas, replaying one recorded picture, and
 * one tap gesture that finds the book or the chapter under the finger. Opening or closing a book
 * moves it on the UI thread: its chapters grow into tiles, the books under it are pushed, its
 * short name becomes its name. The screen reader gets a button per book and per chapter of the
 * opened book, laid over the picture.
 */
const BibleMapGrid = ({
  layout,
  titles,
  books,
  chapterLabel,
  colors,
  onToggle,
  onOpenChapter,
  bookAction,
}: BibleMapGridProps) => {
  const typefaces = useJourneyTypefaces()
  // Drawn again once the screen has arrived: see useSkiaRedrawKey.
  const redrawKey = useSkiaRedrawKey()
  const screenReader = useScreenReaderEnabled()
  const fonts = fontsOf(typefaces)

  // From the last layout to this one, when only the opened book changed: a move to play.
  const [shown, setShown] = useState(layout)
  const [moving, setMoving] = useState<Moving | null>(null)
  if (shown !== layout) {
    setShown(layout)
    if (sameBooks(shown, layout) && shown.openBook !== layout.openBook) {
      // Tapped again before the end: the same move, backwards, from where it is.
      const reverse =
        moving !== null &&
        moving.motion.to === shown &&
        moving.motion.from.openBook === layout.openBook
      setMoving({ id: (moving?.id ?? 0) + 1, motion: planMotion(shown, layout), reverse })
    } else {
      setMoving(null)
    }
  }

  const motion = moving?.motion
  const height = motion ? Math.max(motion.from.height, motion.to.height) : layout.height
  const next: Scene = {
    width: layout.width,
    height,
    frame: frameScene(motion?.from ?? layout, layout),
    base: motion ? null : recordLines(layout, allLines(layout), books, colors, fonts),
    groups: (motion?.groups ?? []).map(group => ({
      shift: group.shift,
      picture: recordLines({ width: layout.width, height }, group.lines, books, colors, fonts),
    })),
    books: (motion?.books ?? []).map(book =>
      bookDrawing(book, books[book.book], layout.width, fonts)
    ),
    chevrons: (motion?.books ?? []).map(book =>
      chevronPath(layout.width - ROW_PADDING, headerMiddle(book.open))
    ),
  }
  const scene = useSharedValue(next)
  const progress = useSharedValue(1)
  const started = useRef(0)
  useLayoutEffect(() => {
    const id = moving?.id ?? 0
    const play = id !== started.current
    started.current = id
    const reverse = moving?.reverse ?? false
    // On the UI thread, where the progress is exact: a reversal starts from where the move is.
    scheduleOnUI(() => {
      const start = reverse ? 1 - progress.get() : 0
      scene.set(next)
      if (!play) return
      progress.set(start)
      progress.set(withSpring(1, OPENING))
    })
  })

  const picture = useDerivedValue(() => {
    const { width, height, base, groups, books, chevrons } = scene.get()
    if (base) return base
    const p = progress.get()
    const recorder = Skia.PictureRecorder()
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height))
    for (const group of groups) {
      canvas.save()
      canvas.translate(0, (1 - p) * group.shift)
      canvas.drawPicture(group.picture)
      canvas.restore()
    }
    for (let index = 0; index < books.length; index++) {
      drawBook(canvas, books[index], p, colors, fonts, chevrons[index])
    }
    return recorder.finishRecordingAsPicture()
  })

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
      const r = hit.kind === 'chapter' ? radiusOf(hit.box.width) : 0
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
    <BibleMapFrame layout={layout} scene={scene} progress={progress} titles={titles}>
      <GestureDetector gesture={tap}>
        <View
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Canvas key={redrawKey} style={{ width: layout.width, height }}>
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
      <OpenBookAction layout={layout} action={bookAction} />
    </BibleMapFrame>
  )
}

export default BibleMapGrid
