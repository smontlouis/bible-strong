import {
  makeImageFromView,
  Skia,
  SkiaPictureView,
  type SkJSIInstance,
  type SkPicture,
} from '@shopify/react-native-skia'
import * as Haptics from 'expo-haptics'
import { useAtomValue, useStore } from 'jotai/react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { PixelRatio, processColor, StyleSheet, View } from 'react-native'

import { appLogger } from '~helpers/agentObservability'
import { toast } from '~helpers/toast'
import i18n from '~i18n'
import { activeTabIdAtom } from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import {
  bookCurlInput,
  bookCurlRequests,
  bookPageTurnAtom,
  bookPageTurnOutcomeAtom,
  bookPagingAtom,
  bookReaderFrames,
  bookRightToLeftAtom,
} from './bookPageTurn'
import { pagesFor } from './BibleDOM/bookPages'
import { CurlBook, type CurlBookHost, type TurnOutcome } from './pageCurl/curlBook'
import { drawCurlMesh, drawFlatPage, drawTouch, type ReaderCapture } from './pageCurl/drawCurl'
import type { Rgba } from './pageCurl/vendor/geometry/mesh'

type Frame = { x: number; y: number; width: number; height: number }

const measure = (view: View | null | undefined) =>
  new Promise<Frame | undefined>(resolve => {
    if (!view) return resolve(undefined)
    view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }))
  })

// The reader's own frame (BibleDOMWrapper). Higher up, the page's web view, moved by
// react-native-teleport, comes out black.
/** Seconds after a finger let go of a page during which the reader's swipe is the same touches. */
const SWIPE_AFTER_DRAG = 1

const capture = async (frame: RefObject<View | null> | undefined, width: number) => {
  try {
    if (!frame?.current) throw new Error('BOOK_PAGE_CURL_NO_READER')
    const image = await makeImageFromView(frame as RefObject<View>)
    if (!image) throw new Error('BOOK_PAGE_CURL_CAPTURE_FAILED')
    return { image, scale: image.width() / width } satisfies ReaderCapture
  } catch (error) {
    appLogger.captureError('webview', 'book_page_curl.capture_failed', error)
    throw error
  }
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// A few columns of pixels down the page: each one crosses every line of text, so two spreads differ
// along them wherever the text falls.
const COLUMNS = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]
/** Part of the columns that must change: more than a picture moving on the page (an avatar). */
const TURNED_SHARE = 0.01

const sample = ({ image }: ReaderCapture) =>
  COLUMNS.map(at =>
    image.readPixels(Math.round(image.width() * at), 0, {
      width: 1,
      height: image.height(),
      colorType: 4,
      alphaType: 1,
    })
  )

type Sample = ReturnType<typeof sample>

const differs = (a: Sample, b: Sample) => {
  let changed = 0
  let pixels = 0
  a.forEach((column, index) => {
    const other = b[index]
    if (!column || !other) return
    for (let i = 0; i < column.length; i += 4) {
      pixels++
      const distance =
        Math.abs(column[i] - other[i]) +
        Math.abs(column[i + 1] - other[i + 1]) +
        Math.abs(column[i + 2] - other[i + 2])
      if (distance > 48) changed++
    }
  })
  return changed > pixels * TURNED_SHARE
}

const toRgba = (color: string): Rgba => {
  const n = processColor(color)
  if (typeof n !== 'number') return [1, 1, 1, 1]
  const argb = n >>> 0
  return [((argb >>> 16) & 255) / 255, ((argb >>> 8) & 255) / 255, (argb & 255) / 255, 1]
}

let emptyPicture: SkPicture | null = null
const empty = () => {
  if (!emptyPicture) {
    const recorder = Skia.PictureRecorder()
    recorder.beginRecording(Skia.XYWHRect(0, 0, 1, 1))
    emptyPicture = recorder.finishRecordingAsPicture()
  }
  return emptyPicture
}

/**
 * Reading mode on iOS and Android: the page turns under the finger, curling like paper round a
 * cylinder (the geometry of pagecurl, pageCurl/vendor). A drag anywhere on the reader takes the page
 * (useBookCurlGesture, on the reader's frame); the footer's arrows play the same turn on their
 * own. The reader is captured, the capture covers it, the reader turns underneath without its own
 * leaf, and the curl draws over a capture of what it shows then.
 */
export default function BookPageCurl({ enabled }: { enabled: boolean }) {
  // The curl's own canvas, over the screen: the reader's frame lies within it.
  const canvasRef = useRef<View>(null)
  const store = useStore()
  const theme = useTheme()
  const activeTabId = useAtomValue(activeTabIdAtom)
  const paging = useAtomValue(bookPagingAtom)
  const [picture, setPicture] = useState<SkPicture | null>(null)
  const [size, setSize] = useState<{ width: number; height: number }>()
  const book = useRef<CurlBook<ReaderCapture> | null>(null)
  // Where the reader's frame lies over the curl's canvas, and its size.
  const reader = useRef<Frame>({ x: 0, y: 0, width: 0, height: 0 })
  const paper = useRef<Rgba>([1, 1, 1, 1])
  paper.current = toRgba(theme.colors.reverse)
  const ink = useRef<Rgba>([0, 0, 0, 1])
  ink.current = toRgba(theme.colors.default)

  const active = enabled && !!activeTabId && paging[activeTabId] === true

  const readerFrame = () => bookReaderFrames.get(store.get(activeTabIdAtom) ?? '')
  // The curl turns the right-hand page to go forward. Hebrew reads the other way: the same
  // gestures and curls, the next page on the left.
  const rightToLeft = () =>
    store.get(bookRightToLeftAtom)[store.get(activeTabIdAtom) ?? ''] === true

  const layout = async () => {
    const [canvas, frame] = await Promise.all([
      measure(canvasRef.current),
      measure(readerFrame()?.current),
    ])
    if (!canvas || !frame || !book.current) return
    reader.current = {
      x: frame.x - canvas.x,
      y: frame.y - canvas.y,
      width: frame.width,
      height: frame.height,
    }
    book.current.setLayout(
      frame.width,
      frame.height,
      PixelRatio.get(),
      pagesFor(frame.width, frame.height) == 2
    )
  }

  // Measured again before each turn, but never under one (a new layout ends it).
  const relayout = () => (book.current?.turning ? Promise.resolve() : layout())

  useEffect(() => {
    let cleared = 0
    const host: CurlBookHost<ReaderCapture> = {
      capture: () => capture(readerFrame(), reader.current.width),
      // The web view's snapshot lags its page by a few frames after it painted: the reader is
      // captured again until it differs from the picture taken before the turn.
      captureTurned: async from => {
        const before = sample(from)
        let turned = await capture(readerFrame(), reader.current.width)
        for (let attempt = 0; attempt < 10 && !differs(before, sample(turned)); attempt++) {
          await wait(50)
          turned.image.dispose()
          turned = await capture(readerFrame(), reader.current.width)
        }
        return turned
      },
      turnReader: forward =>
        new Promise<TurnOutcome>((resolve, reject) => {
          const tabId = store.get(activeTabIdAtom)
          if (!tabId) return reject(new Error('BOOK_PAGE_CURL_NO_TAB'))
          const id = Date.now() + Math.random()
          const unsubscribe = store.sub(bookPageTurnOutcomeAtom, () => {
            const outcome = store.get(bookPageTurnOutcomeAtom)
            if (outcome?.id !== id) return
            unsubscribe()
            resolve(outcome.outcome)
          })
          store.set(bookPageTurnAtom, {
            tabId,
            direction: forward !== rightToLeft() ? 'next' : 'previous',
            id,
            instant: true,
          })
        }),
      // Freed once the canvas has let go of the last picture drawing it.
      release: ({ image }) => setTimeout(() => image.dispose(), 500),
      paper: () => paper.current,
      // The page that resisted under the finger has come: it gives way with a light tap.
      unlocked: () => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      },
      // Waited for and never came: said once, with a tap felt under the finger.
      failed: () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
        toast.info(i18n.t('bible.readingMode.turnFailed'))
      },
      draw: scene => {
        cancelAnimationFrame(cleared)
        if (!scene) {
          // The reader shows what the curl showed last: the curl goes once it has painted.
          cleared = requestAnimationFrame(() => setPicture(null))
          return
        }
        const { x, y, width, height } = reader.current
        const recorder = Skia.PictureRecorder()
        const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, x + width * 2, y + height * 2))
        canvas.translate(x, y)
        const made: SkJSIInstance<string>[] = []
        for (const { page, x: at } of scene.flat) {
          made.push(...drawFlatPage(canvas, page, at, height, paper.current))
        }
        scene.layers((mesh, layer) => {
          made.push(...drawCurlMesh(canvas, mesh, layer.page, layer, paper.current))
        })
        if (scene.touch) made.push(...drawTouch(canvas, scene.touch, ink.current, paper.current))
        const next = recorder.finishRecordingAsPicture()
        for (const m of made) m.dispose()
        setPicture(next)
      },
    }
    const curl = new CurlBook(host)
    book.current = curl
    return () => {
      cancelAnimationFrame(cleared)
      curl.destroy()
      book.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store])

  // The view holds on to the picture it draws, so the previous one can go once this one shows.
  useEffect(() => () => picture?.dispose(), [picture])

  useEffect(() => {
    if (!active) return
    void layout()
    bookCurlInput.current = {
      dragStart: (start, location, velocityX) => {
        if (store.get(activeTabIdAtom) == null) return false
        return book.current?.dragStart(start, location, velocityX) ?? false
      },
      dragMove: location => book.current?.dragMove(location),
      dragEnd: (location, velocityX) => book.current?.dragEnd(location, velocityX),
      dragCancel: () => book.current?.dragCancel(),
      busy: () => book.current?.turning ?? false,
      touch: location => {
        void relayout()
        book.current?.press(location)
      },
      release: () => book.current?.release(),
    }
    // The footer's arrows play the turn on their own.
    bookCurlRequests.handle = request => {
      if (request.tabId !== store.get(activeTabIdAtom) || !book.current) return false
      // The finger turned the page already: the reader saw the same touches as a swipe.
      if (request.swipe && book.current.touchedWithin(SWIPE_AFTER_DRAG)) return true
      const forward = (request.direction === 'next') !== rightToLeft()
      void relayout().then(() => book.current?.turn(forward))
      return true
    }
    return () => {
      bookCurlInput.current = undefined
      bookCurlRequests.handle = undefined
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, active, activeTabId, size])

  return (
    <View
      ref={canvasRef}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout
        setSize({ width, height })
      }}
    >
      <SkiaPictureView picture={picture ?? empty()} style={StyleSheet.absoluteFill} />
    </View>
  )
}
