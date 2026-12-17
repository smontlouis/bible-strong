import { Canvas, Fill, ImageShader, Shader, Skia, type SkImage } from '@shopify/react-native-skia'
import { useAtomValue, useStore } from 'jotai/react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { captureRef } from 'react-native-view-shot'
import { scheduleOnRN } from 'react-native-worklets'

import { appLogger } from '~helpers/agentObservability'
import { activeTabIdAtom } from '~state/tabs'
import {
  bookCurlRequests,
  bookPageTurnAtom,
  bookPageTurnOutcomeAtom,
  bookPagingAtom,
  bookReaderFrames,
} from './bookPageTurn'

type Direction = 'next' | 'previous'

/**
 * The leaf: `leaf` is the spread it turns from (its right-hand page rolls), `under` the spread it
 * reveals. Rolled over, the leaf's back shows the revealed spread's left-hand page, as in a book.
 * The fold runs from the outer edge (`fold` = the width: nothing turned) to the spine (all turned).
 * Until the revealed spread is captured, `underMode` draws plain paper (0) or lets the reader
 * underneath show (1, the reader has already turned).
 */
const curl = Skia.RuntimeEffect.Make(`
uniform shader leaf;
uniform shader under;
uniform float2 size;
uniform float spine;
uniform float fold;
uniform float radius;
uniform float underMode;

const float PI = 3.14159265;

half4 paper() {
  return half4(leaf.eval(float2(spine + 24.0, 8.0)).rgb, 1.0);
}

// The back of the leaf at the leaf's own abscissa u, once laid flat over the left-hand page.
half4 back(float u, float y, float light) {
  half4 c = underMode > 1.5 ? under.eval(float2(2.0 * spine - u, y)) : paper();
  return half4(c.rgb * light, 1.0);
}

half4 revealed(float2 p, float shade) {
  if (underMode > 1.5) {
    half4 c = under.eval(p);
    return half4(c.rgb * (1.0 - shade), 1.0);
  }
  if (underMode > 0.5) return half4(0.0, 0.0, 0.0, shade);
  return half4(paper().rgb * (1.0 - shade), 1.0);
}

half4 main(float2 p) {
  float x = p.x;
  float w = size.x;
  if (fold >= w - 0.5) return leaf.eval(p);
  if (fold <= spine + 0.5) {
    return x < spine ? back(2.0 * spine - x, p.y, 1.0) : revealed(p, 0.0);
  }
  float r = max(radius, 0.5);
  // The part of the leaf rolled over, lying flat face down.
  float ub = fold + PI * r + (fold - x);
  if (x < fold && ub >= spine && ub <= w) return back(ub, p.y, 0.97);
  // The cylinder: its upper half (the back) over its lower half (the front).
  if (x >= fold && x <= fold + r) {
    float s = clamp((x - fold) / r, 0.0, 1.0);
    float u = fold + r * (PI - asin(s));
    if (u <= w) return back(u, p.y, 0.82 + 0.18 * s);
    u = fold + r * asin(s);
    if (u <= w) {
      half4 c = leaf.eval(float2(u, p.y));
      return half4(c.rgb * (1.0 - 0.4 * pow(s, 4.0)), 1.0);
    }
  }
  // The left-hand page stays until the leaf comes down over it; the leaf's front, still flat.
  if (x < fold) return leaf.eval(p);
  // Past the curl: the revealed spread, in the curl's shadow.
  float d = max(x - (fold + r), 0.0);
  return revealed(p, 0.35 * exp(-d / (r * 0.9 + 6.0)));
}
`)!

// The width of the page's outer margin that takes the finger (narrower than the margin, so the
// text's own taps reach it), and the room left at the top and the bottom for the reader's buttons.
const EDGE_WIDTH = 24
const EDGE_TOP = 0.12
const EDGE_BOTTOM = 0.12
const TURN_DURATION = 420
// A turn that never settles (the page gone, a chapter too slow) gives the reader back.
const SESSION_TIMEOUT = 5000

const timing = { duration: TURN_DURATION, easing: Easing.out(Easing.cubic) }

type Session = {
  direction: Direction
  turnId: number
  outcome?: 'turned' | 'refused'
  /** The finger let go: whether the turn goes through. */
  released?: boolean
  completed?: boolean
  /** Turning back a page the finger gave up on. */
  undoId?: number
  /** The capture of the spread turned from. */
  from: SkImage
  timeout: ReturnType<typeof setTimeout>
}

// The reader's own frame (BibleDOMWrapper), without the leaf drawn over it. Higher up, the page's
// web view, moved by react-native-teleport, comes out black.
const capture = async (frame: RefObject<View | null> | undefined) => {
  if (!frame?.current) throw new Error('BOOK_PAGE_CURL_NO_READER')
  const data = await captureRef(frame, { format: 'jpg', quality: 0.9, result: 'base64' })
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(data))
  if (!image) throw new Error('BOOK_PAGE_CURL_DECODE_FAILED')
  return image
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// A few points across the right-hand page, where two spreads differ.
const sample = (image: SkImage) => {
  const values: number[] = []
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      const x = Math.round(image.width() * (0.55 + i * 0.07))
      const y = Math.round(image.height() * (0.12 + j * 0.15))
      const pixel = image.readPixels(x, y, { width: 1, height: 1, colorType: 4, alphaType: 1 })
      if (pixel) values.push(pixel[0], pixel[1], pixel[2])
    }
  }
  return values.join()
}

/**
 * The spread turned to. The web view's snapshot lags its page by a few frames after it painted:
 * the reader is captured again until it differs from the spread turned from.
 */
const captureTurned = async (frame: RefObject<View | null> | undefined, from: SkImage) => {
  const before = sample(from)
  let image = await capture(frame)
  for (let attempt = 0; attempt < 10 && sample(image) === before; attempt++) {
    await wait(50)
    image.dispose()
    image = await capture(frame)
  }
  return image
}

/**
 * Reading mode on iOS: the page turns under the finger, its leaf rolling like paper (Apple Books).
 * The reader is captured, the capture covers it, the reader turns its page underneath without its
 * own leaf, and a shader rolls the captured page over a capture of the spread turned to. The outer
 * margins take the finger; a swipe over the text asks for the same turn, played on its own.
 */
export default function BookPageCurl({
  readerRef,
  enabled,
}: {
  /** The reader's frame: what is captured, and where the leaf is drawn. */
  readerRef: RefObject<View | null>
  enabled: boolean
}) {
  const store = useStore()
  const activeTabId = useAtomValue(activeTabIdAtom)
  const paging = useAtomValue(bookPagingAtom)
  const { width: windowWidth } = useWindowDimensions()
  const [frame, setFrame] = useState<{ width: number; height: number }>()
  const [images, setImages] = useState<{ leaf: SkImage; under?: SkImage }>()
  const session = useRef<Session | undefined>(undefined)
  const busy = useRef(false)
  const precapture = useRef<Promise<SkImage> | undefined>(undefined)
  const earlyRelease = useRef<boolean | undefined>(undefined)

  const width = useSharedValue(frame?.width ?? 0)
  const spine = useSharedValue(0)
  const fold = useSharedValue(0)
  const underMode = useSharedValue(0)
  // The leaf follows the finger only once both spreads are known.
  const following = useSharedValue(false)
  const fingerX = useSharedValue(0)
  const originX = useSharedValue(0)
  // Where the captured frame lies, over the leaf's own canvas.
  const [imageRect, setImageRect] = useState({ x: 0, y: 0, width: 0, height: 0 })
  const readerFrame = () => bookReaderFrames.get(store.get(activeTabIdAtom) ?? '')

  const active = enabled && !!activeTabId && paging[activeTabId] === true

  // A swipe that came during a turn: played once it is over.
  const queued = useRef<Direction | undefined>(undefined)
  const end = () => {
    const current = session.current
    if (current) clearTimeout(current.timeout)
    session.current = undefined
    following.value = false
    setImages(previous => {
      // Freed once the canvas has let them go.
      if (previous) {
        setTimeout(() => {
          previous.leaf.dispose()
          previous.under?.dispose()
          if (current && current.from !== previous.leaf && current.from !== previous.under) {
            current.from.dispose()
          }
        }, 500)
      }
      return undefined
    })
    busy.current = false
    const next = queued.current
    queued.current = undefined
    if (next) setTimeout(() => void begin(next, true), 0)
  }

  const sendTurn = (direction: Direction) => {
    const tabId = store.get(activeTabIdAtom)
    const id = Date.now() + Math.random()
    if (tabId) store.set(bookPageTurnAtom, { tabId, direction, id, instant: true })
    return id
  }

  // Where the leaf lies when the turn is done, or given up.
  const doneFold = (direction: Direction) => (direction === 'next' ? spine.value : width.value)
  const startFold = (direction: Direction) => (direction === 'next' ? width.value : spine.value)

  const settle = () => {
    const current = session.current
    if (!current?.released || !current.outcome) return
    if (current.outcome === 'refused') {
      if (current.completed) {
        // Nowhere to go: the leaf falls back.
        current.completed = false
        fold.value = withTiming(startFold(current.direction), timing, () => scheduleOnRN(end))
        return
      }
      return end()
    }
    if (current.completed) return end()
    // Given up: the reader turns back under the capture of the spread it left.
    if (current.undoId === undefined) {
      current.undoId = sendTurn(current.direction === 'next' ? 'previous' : 'next')
    }
  }

  const release = (completed: boolean) => {
    const current = session.current
    if (!current) return
    current.released = true
    current.completed = completed
    settle()
  }

  const animateTo = (completed: boolean) => {
    const current = session.current
    if (!current) return
    const target = completed ? doneFold(current.direction) : startFold(current.direction)
    fold.value = withTiming(target, timing, () => scheduleOnRN(release, completed))
  }

  const prepare = () => {
    if (busy.current || precapture.current) return
    const pending = capture(readerFrame())
    precapture.current = pending
    pending
      .catch(() => {})
      .finally(() => {
        // Kept until the gesture that asked for it starts, or gives up.
        setTimeout(() => {
          if (precapture.current === pending) precapture.current = undefined
        }, 1500)
      })
  }

  const begin = async (direction: Direction, auto: boolean) => {
    if (busy.current || !frame) return
    busy.current = true
    earlyRelease.current = undefined
    try {
      const pending = precapture.current ?? capture(readerFrame())
      precapture.current = undefined
      const leaf = await pending
      const measure = (view: View | null | undefined) =>
        new Promise<{ x: number; y: number; width: number; height: number }>(resolve => {
          if (!view) return resolve({ x: 0, y: 0, width: frame.width, height: frame.height })
          view.measureInWindow((x, y, w, h) => resolve({ x, y, width: w, height: h }))
        })
      const [canvas, reader] = await Promise.all([
        measure(readerRef.current),
        measure(readerFrame()?.current),
      ])
      setImageRect({
        x: reader.x - canvas.x,
        y: reader.y - canvas.y,
        width: reader.width,
        height: reader.height,
      })
      // The fold runs down the middle of the window (BibleDOMWrapper's crease).
      spine.value = windowWidth / 2 - canvas.x
      originX.value = canvas.x
      width.value = frame.width
      underMode.value = 0
      following.value = false
      fold.value = width.value
      setImages({ leaf })
      const turnId = sendTurn(direction)
      session.current = {
        direction,
        turnId,
        from: leaf,
        timeout: setTimeout(end, SESSION_TIMEOUT),
      }
      // The finger may have let go while the reader was being captured.
      const letGo = auto ? true : earlyRelease.current
      earlyRelease.current = undefined
      if (direction === 'next') {
        following.value = true
        if (letGo !== undefined) animateTo(letGo)
      } else if (letGo !== undefined) {
        session.current.released = true
        session.current.completed = letGo
      }
    } catch (error) {
      appLogger.captureError('webview', 'book_page_curl.capture_failed', error)
      busy.current = false
      // Without its capture, the page still turns, with its own leaf.
      const tabId = store.get(activeTabIdAtom)
      if (tabId) store.set(bookPageTurnAtom, { tabId, direction, id: Date.now() })
    }
  }

  // The reader says how each turn asked of it went.
  useEffect(
    () =>
      store.sub(bookPageTurnOutcomeAtom, () => {
        const outcome = store.get(bookPageTurnOutcomeAtom)
        const current = session.current
        if (!outcome || !current) return
        if (outcome.id === current.undoId) return end()
        if (outcome.id !== current.turnId) return
        current.outcome = outcome.outcome
        const from = current.from
        if (outcome.outcome === 'refused') {
          if (current.direction === 'previous') return end()
          return settle()
        }
        if (current.direction === 'next') {
          underMode.value = 1
          captureTurned(readerFrame(), from).then(
            under => {
              if (session.current !== current) return
              setImages(previous => previous && { ...previous, under })
              underMode.value = 2
            },
            () => {}
          )
          return settle()
        }
        // Back a page: the leaf is the spread turned to, laid over the one left.
        captureTurned(readerFrame(), from).then(
          leaf => {
            if (session.current !== current) return
            setImages(previous => previous && { leaf, under: previous.leaf })
            underMode.value = 2
            if (current.released) {
              fold.value = spine.value
              animateTo(current.completed ?? true)
              return
            }
            fold.value = spine.value
            following.value = true
          },
          () => end()
        )
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, frame]
  )

  // A swipe over the text asks for a turn: the leaf plays it on its own.
  useEffect(() => {
    if (!active) return
    bookCurlRequests.handle = request => {
      if (request.tabId !== store.get(activeTabIdAtom)) return false
      if (busy.current) queued.current = request.direction
      else void begin(request.direction, true)
      return true
    }
    return () => {
      bookCurlRequests.handle = undefined
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, active, frame])

  useEffect(() => {
    if (!active && busy.current) end()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const edgeGesture = (direction: Direction) =>
    Gesture.Pan()
      .activeOffsetX(direction === 'next' ? -10 : 10)
      .failOffsetY([-24, 24])
      .onBegin(() => {
        scheduleOnRN(prepare)
      })
      .onStart(event => {
        fingerX.value = event.absoluteX - originX.value
        scheduleOnRN(begin, direction, false)
      })
      .onUpdate(event => {
        fingerX.value = event.absoluteX - originX.value
        if (!following.value) return
        // The leaf's outer edge stays under the finger.
        const x = Math.min(width.value, Math.max(0, fingerX.value))
        fold.value = spine.value + (x / width.value) * (width.value - spine.value)
      })
      .onEnd(event => {
        const half = spine.value + (width.value - spine.value) / 2
        const completed =
          direction === 'next'
            ? event.velocityX < -300 || (event.velocityX < 300 && fold.value < half)
            : event.velocityX > 300 || (event.velocityX > -300 && fold.value > half)
        if (following.value) scheduleOnRN(animateTo, completed)
        else scheduleOnRN(releaseEarly, completed)
      })

  // Let go before the leaf could follow (the previous spread still on its way).
  const releaseEarly = (completed: boolean) => {
    const current = session.current
    if (!current) {
      // The capture is still on its way: the turn starts, then plays on its own.
      if (busy.current) earlyRelease.current = completed
      return
    }
    current.released = true
    current.completed = completed
    if (current.direction === 'next') animateTo(completed)
    else settle()
  }

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
      onLayout={event =>
        setFrame({
          width: event.nativeEvent.layout.width,
          height: event.nativeEvent.layout.height,
        })
      }
    >
      {images && frame && (
        <CurlCanvas
          images={images}
          frame={frame}
          rect={imageRect}
          spine={spine}
          fold={fold}
          underMode={underMode}
        />
      )}
      {active && (
        <>
          <GestureDetector gesture={edgeGesture('next')}>
            <View
              testID="book-page-curl-next"
              collapsable={false}
              style={[styles.edge, { right: 0 }]}
            />
          </GestureDetector>
          <GestureDetector gesture={edgeGesture('previous')}>
            <View
              testID="book-page-curl-previous"
              collapsable={false}
              style={[styles.edge, { left: 0 }]}
            />
          </GestureDetector>
        </>
      )}
    </View>
  )
}

function CurlCanvas({
  images,
  frame,
  rect,
  spine,
  fold,
  underMode,
}: {
  rect: { x: number; y: number; width: number; height: number }
  images: { leaf: SkImage; under?: SkImage }
  frame: { width: number; height: number }
  spine: SharedValue<number>
  fold: SharedValue<number>
  underMode: SharedValue<number>
}) {
  const uniforms = useDerivedValue(() => {
    // The curl opens as the leaf leaves either end of its course.
    const course = Math.min(fold.value - spine.value, frame.width - fold.value)
    return {
      size: [frame.width, frame.height],
      spine: spine.value,
      fold: fold.value,
      radius: Math.max(0, course) * 0.35,
      underMode: underMode.value,
    }
  })

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Fill>
        <Shader source={curl} uniforms={uniforms}>
          <ImageShader image={images.leaf} fit="fill" rect={rect} />
          <ImageShader image={images.under ?? images.leaf} fit="fill" rect={rect} />
        </Shader>
      </Fill>
    </Canvas>
  )
}

const styles = StyleSheet.create({
  edge: {
    position: 'absolute',
    top: `${EDGE_TOP * 100}%`,
    bottom: `${EDGE_BOTTOM * 100}%`,
    width: EDGE_WIDTH,
  },
})
