// The turns of reading mode's pages, after pagecurl's book (vendor/README.md), for a reader that
// is a single web view showing one spread (or one page) at a time. A turn starts on a picture of
// what the reader shows; the reader then turns underneath without its own animation, and once it
// has painted, the page lifts over a picture of what it shows now: until then it lies flat, the
// finger followed but not drawn. A turn given up turns the reader back before the curl lets it
// show again.

import { Easing, Tween } from './vendor/animation'
import {
  CurlDriver,
  Kind,
  Spine,
  type CurlInputs,
  type Direction,
  type Point,
  type TurnState,
} from './vendor/geometry/drive'
import { buildCurlMesh, type CurlColors, type CurlMesh, type Rgba } from './vendor/geometry/mesh'

export type TurnOutcome = 'turned' | 'refused'

/** One page of a turn: part of a picture of the reader, or paper until there is one. */
export type CurlBookPage<C> = { capture: C | null; x: number; width: number }

export type CurlBookLayer<C> = {
  page: CurlBookPage<C>
  frame: readonly [x: number, y: number, width: number, height: number]
  pixelRatio: number
  flip: boolean
}

/** A frame of a turn: the pages lying flat, then the turning page's layers. */
/**
 * The mark under the finger while the page waits to lift: a dot at `x`, `y` (points of the
 * reader) drawn at `opacity`, turning into a spinner at `spin` radians once the wait is long.
 */
export type CurlBookTouch = { x: number; y: number; opacity: number; spin: number | null }

export type CurlBookScene<C> = {
  flat: { page: CurlBookPage<C>; x: number }[]
  /** Calls `draw` for each layer; the mesh is reused by the next one, so draw it right away. */
  layers: (draw: (mesh: CurlMesh, layer: CurlBookLayer<C>) => void) => void
  touch?: CurlBookTouch
}

export interface CurlBookHost<C> {
  /**
   * The page held under the finger, resisting while it waited, has come and now turns freely: a
   * light tap under the finger.
   */
  unlocked?(): void
  /** A picture of what the reader shows now. */
  capture(): Promise<C>
  /** A picture of what the reader shows after a turn, `from` being the one taken before it. */
  captureTurned(from: C): Promise<C>
  /** Turns the reader underneath, without its own animation, once it is covered. */
  turnReader(forward: boolean): Promise<TurnOutcome>
  /** Frees a picture once nothing draws it. */
  release(capture: C): void
  /** The paper's colour: the back of a page, and the shadows. */
  paper(): Rgba
  /** Draws a frame of the turn; null lets the reader show again. */
  draw(scene: CurlBookScene<C> | null): void
  /** A turn waited on long enough to show the spinner, then never came. */
  failed?(): void
}

export type CurlBookOptions = {
  /** Seconds for a turn played on its own (a tap on the footer's arrows). */
  turnDuration?: number
  /** Seconds for a drag to catch up with the finger, and to settle once let go. */
  dragDuration?: number
  /** A turn that never settles (a chapter too slow) gives the reader back. */
  timeout?: number
}

/** Horizontal speed past which a finger let go flicks the page, in points per second. */
export const FLICK_VELOCITY = 300
/** Seconds the mark under the finger takes to fade in or out. */
const TOUCH_FADE = 0.08
/** A finger still for longer than this is holding a verse, not turning: its mark goes. */
const PRESS_HOLD = 0.3
/** Seconds of waiting after which the mark becomes a spinner. */
export const SPINNER_DELAY = 0.4
/** Seconds of waiting after which a refusal is a page that never came, not the book's end. */
export const NEVER_CAME_AFTER = 1
/**
 * While the page is not there yet, the finger lifts its edge only so far, ever harder, like a list
 * pulled past its end on iOS: the most it lifts, as a share of a whole turn's travel.
 */
export const RESIST_CEILING = 0.2
/** Points the edge must lift before the page leaves lying flat for the curl. */
const RESIST_BLEND = 12
/** How readily the resisting page follows the finger at first (iOS's rubber band: 0.55). */
const RESIST_STIFFNESS = 0.55
/** A resisting page let go after moving this far towards the turn, in points, turns once there. */
const EARLY_TURN_DISTANCE = 24
/** Seconds the page must have resisted under the finger for its freeing to be felt. */
const UNLOCK_FELT_AFTER = 0.15
/** Turns of the spinner per second. */
const SPINNER_SPEED = 1.2
const KEYS = ['time', 'radius', 'angle'] as const

type Session<C> = {
  forward: boolean
  direction: Direction
  state: TurnState
  from: C | null
  to: C | null
  model: CurlInputs
  tweens: Partial<Record<keyof CurlInputs, Tween>>
  /** The finger still holds the page. */
  dragging: boolean
  /** A turn played on its own, not under a finger. */
  animated: boolean
  /** Where the page goes once let go, and when it gets there. */
  complete: boolean | null
  finishAt: number | null
  outcome: TurnOutcome | 'pending'
  undo: 'no' | 'asked' | 'done'
  /** When it began, and when the page lifted, in seconds. */
  startedAt: number
  liftedAt: number | null
  /** Where the finger is (or was let go), in points of the reader; null for a turn on its own. */
  location: Point | null
  /** Where the finger took the page. */
  grab: Point | null
  /** The inputs drawn last while the page waited, resisting (null before it lifted any). */
  held: CurlInputs | null
  /** When the waiting page first lifted under the finger. */
  resistedSince: number | null
  timeout: ReturnType<typeof setTimeout>
}

const now = () => performance.now() / 1000

export class CurlBook<C> {
  #width = 0
  #height = 0
  #pixelRatio = 1
  #spread = true
  #driver = new CurlDriver(Spine.Center, [0, 0, 1, 1])
  #session: Session<C> | null = null
  #queued: boolean | null = null
  /** When a finger last held or let go of a page, in seconds. */
  #fingerAt = -Infinity
  // A finger down on the reader, not yet turning: its mark shows at once.
  #press: { location: Point; at: number; releasedAt: number | null } | null = null
  #raf = 0
  #destroyed = false
  readonly #options: Required<CurlBookOptions>

  constructor(
    readonly host: CurlBookHost<C>,
    options: CurlBookOptions = {}
  ) {
    this.#options = { turnDuration: 0.25, dragDuration: 0.2, timeout: 12, ...options }
  }

  /** A turn is under way: the reader is covered. */
  get turning() {
    return this.#session !== null
  }

  /** The finger holds a page. */
  get dragging() {
    return this.#session?.dragging ?? false
  }

  /**
   * A finger holds a page, or let go of one less than `seconds` ago: the reader's own swipe over
   * the same touches must not turn another page.
   */
  touchedWithin(seconds: number) {
    return this.dragging || now() - this.#fingerAt < seconds
  }

  /** The reader's size in points, its pixels per point, and whether it shows two pages. */
  setLayout(width: number, height: number, pixelRatio: number, spread: boolean) {
    if (
      width === this.#width &&
      height === this.#height &&
      pixelRatio === this.#pixelRatio &&
      spread === this.#spread
    )
      return
    if (this.#session) this.#end()
    this.#width = width
    this.#height = height
    this.#pixelRatio = pixelRatio
    this.#spread = spread
    this.#driver = new CurlDriver(spread ? Spine.Center : Spine.Left, [0, 0, width, height])
  }

  /**
   * A finger started dragging across the reader, from `start` and now at `location`, at
   * `velocityX`. Returns whether it holds a page.
   */
  /** A finger touched the reader at `location`: its mark shows under it right away. */
  press(location: Point) {
    if (this.#destroyed || this.#session) return
    this.#press = { location, at: now(), releasedAt: null }
    this.#schedule()
  }

  /** The finger touching the reader let go, or isn't turning: its mark fades. */
  release() {
    const press = this.#press
    if (!press || press.releasedAt !== null) return
    press.releasedAt = now()
    this.#schedule()
  }

  dragStart(start: Point, location: Point, velocityX: number): boolean {
    if (this.#destroyed || this.#session || this.#width <= 0) return false
    const dx = location[0] - start[0]
    const direction: Direction =
      Math.abs(velocityX) > FLICK_VELOCITY ? (velocityX >= 0 ? 1 : 0) : dx >= 0 ? 1 : 0
    const session = this.#begin(Kind.Drag, location, direction)
    if (!session) return false
    session.dragging = true
    session.location = location
    session.grab = location
    // The mark showed from the touch: the wait counts from there.
    if (this.#press) session.startedAt = this.#press.at
    this.#press = null
    this.#fingerAt = now()
    return true
  }

  dragMove(location: Point) {
    const session = this.#session
    if (!session?.dragging) return
    session.location = location
    const inputs = this.#driver.inputsAt(session.state, location)
    for (const key of KEYS) session.model[key] = Math.fround(inputs[key])
    this.#schedule()
  }

  /** The finger let go at `location`, moving at `velocityX`: the page turns or falls back. */
  dragEnd(location: Point, velocityX: number) {
    const session = this.#session
    if (!session?.dragging) return
    session.dragging = false
    session.location = location
    this.#fingerAt = now()
    const flick = Math.abs(velocityX) > FLICK_VELOCITY
    let end: Direction = flick ? (velocityX >= 0 ? 1 : 0) : location[0] > this.#width / 2 ? 1 : 0
    // The page held back: what counts is the way the finger went, not where the page got to.
    if (!flick && session.to === null && !session.animated) {
      end =
        this.#moved(session) >= EARLY_TURN_DISTANCE
          ? session.direction
          : session.direction === 0
            ? 1
            : 0
    }
    this.#settle(session, end === session.direction && session.outcome !== 'refused')
  }

  /** The finger was taken away: the page falls back. */
  dragCancel() {
    const session = this.#session
    if (!session?.dragging) return
    session.dragging = false
    this.#fingerAt = now()
    this.#settle(session, false)
  }

  /** Plays a turn on its own. One asked for during a turn plays after it. */
  turn(forward: boolean) {
    if (this.#destroyed || this.#width <= 0) return
    if (this.#session) {
      this.#queued = forward
      return
    }
    const session = this.#begin(Kind.Turn, [0, 0], forward ? 0 : 1)
    if (session) session.complete = true
  }

  destroy() {
    if (this.#destroyed) return
    if (this.#session) this.#end()
    this.#destroyed = true
    cancelAnimationFrame(this.#raf)
  }

  #begin(kind: typeof Kind.Drag | typeof Kind.Turn, location: Point, direction: Direction) {
    const forward = direction === 0
    const animated = kind === Kind.Turn
    const state = this.#driver.begin(kind, location, direction)
    const target = animated ? this.#driver.target(state) : this.#driver.inputsAt(state, location)
    const session: Session<C> = {
      forward,
      direction,
      state,
      from: null,
      to: null,
      model: { time: 0, radius: 0, angle: 0 },
      tweens: {},
      dragging: false,
      animated,
      complete: null,
      finishAt: null,
      outcome: 'pending',
      undo: 'no',
      startedAt: now(),
      liftedAt: null,
      location: null,
      grab: null,
      held: null,
      resistedSince: null,
      timeout: setTimeout(() => {
        if (this.#session !== session) return
        // The reader never answered: the page never came. Turned but not pictured, it shows anyway.
        if (session.outcome === 'pending') this.host.failed?.()
        this.#end()
      }, this.#options.timeout * 1000),
    }
    for (const key of KEYS) session.model[key] = Math.fround(target[key])
    // The page lies flat until the reader has turned under it (#lift).
    this.#session = session
    void this.#run(session)
    return session
  }

  // The pictures, and the reader turned underneath once covered.
  async #run(session: Session<C>) {
    try {
      const from = await this.host.capture()
      if (this.#session !== session) return this.host.release(from)
      session.from = from
      this.#render()
      this.#schedule()
      // The picture is on screen before the reader turns under it.
      await nextFrame()
      if (this.#session !== session) return
      const outcome = await this.host.turnReader(session.forward)
      if (this.#session !== session) return
      session.outcome = outcome
      if (outcome === 'refused') {
        // Nowhere to turn to: the page falls back, whatever the finger does. Refused once the
        // spinner showed, it is a page that never came (offline, too slow), not the book's end.
        if (now() - session.startedAt >= NEVER_CAME_AFTER) this.host.failed?.()
        session.dragging = false
        this.#settle(session, false)
        return
      }
      this.#check(session)
      const to = await this.host.captureTurned(from)
      if (this.#session !== session) return this.host.release(to)
      session.to = to
      this.#lift(session)
    } catch {
      if (this.#session === session) this.#end()
    }
  }

  /**
   * What the page uncovers is there: it lifts from lying flat and catches up with the finger, or
   * turns all the way when played on its own or already let go to turn. Let go to fall back, it
   * never lifts.
   */
  #lift(session: Session<C>) {
    const t = now()
    // Where the page is on screen: lying flat, or held back under the finger. It goes on from there.
    const shown = this.#early(session, t)
    if (
      session.dragging &&
      session.resistedSince !== null &&
      t - session.resistedSince >= UNLOCK_FELT_AFTER
    )
      this.host.unlocked?.()
    session.liftedAt = t
    const turning = session.animated || session.complete === true
    const duration = session.animated ? this.#options.turnDuration : this.#options.dragDuration
    for (const key of KEYS) {
      const [start, end] = this.#driver.range(session.state, key)
      if (session.complete === false) {
        delete session.tweens[key]
        session.model[key] = Math.fround(start)
        continue
      }
      if (session.complete === true) session.model[key] = Math.fround(end)
      // Let go to turn, the page keeps the slant the finger gave it and lies square only as it
      // lands: it goes on the way the finger went (up and left, say), not straight across.
      const timing =
        key !== 'angle'
          ? Easing.inOut
          : session.complete === true && !session.animated
            ? Easing.curlIn
            : session.state.kind < Kind.DragBack
              ? Easing.curlOut
              : Easing.curlIn
      // Under the finger the tween follows the model as it moves; a turn goes to its end.
      session.tweens[key] = new Tween(
        Math.fround(shown?.[key] ?? start),
        turning ? session.model[key] : undefined,
        duration,
        timing,
        t
      )
    }
    if (turning) session.finishAt = t + duration
    this.#schedule()
  }

  #settle(session: Session<C>, complete: boolean) {
    session.complete = complete
    // Not lifted yet: where it goes is played once it lifts. Held back under the finger, the page
    // springs back flat when given up; let go to turn, it stays where the finger left it and turns
    // on from there, never back the other way first.
    if (session.to === null) {
      const t = now()
      const held = session.held
      for (const key of KEYS) {
        delete session.tweens[key]
        const [start] = this.#driver.range(session.state, key)
        if (held) {
          const timing = key === 'angle' ? Easing.ease : Easing.inOut
          session.tweens[key] = new Tween(
            held[key],
            complete ? held[key] : Math.fround(start),
            this.#options.dragDuration,
            timing,
            t
          )
        }
      }
      if (!complete) session.finishAt = t + (held ? this.#options.dragDuration : 0)
      this.#schedule()
      return
    }
    const t = now()
    const p = presentation(session, t)
    for (const key of KEYS) {
      const [start, end] = this.#driver.range(session.state, key)
      const value = Math.fround(complete ? end : start)
      // Turning, the slant holds until the page lands (#lift).
      const timing = key !== 'angle' ? Easing.inOut : complete ? Easing.curlIn : Easing.ease
      session.tweens[key] = new Tween(p[key], value, this.#options.dragDuration, timing, t)
      session.model[key] = value
    }
    session.finishAt = t + this.#options.dragDuration
    this.#schedule()
  }

  /** Once the page has landed and the reader has answered, the reader shows again. */
  #check(session: Session<C>) {
    if (this.#session !== session || session.complete === null || session.finishAt === null) return
    if (now() < session.finishAt) return
    if (session.outcome === 'pending') return
    if (session.outcome === 'refused' || session.complete) return this.#end()
    // Given up: the reader turns back under the picture of what it showed.
    if (session.undo !== 'no') return
    session.undo = 'asked'
    this.host.turnReader(!session.forward).then(
      () => {
        session.undo = 'done'
        if (this.#session === session) this.#end()
      },
      () => {
        if (this.#session === session) this.#end()
      }
    )
  }

  #end() {
    const session = this.#session
    if (!session) return
    clearTimeout(session.timeout)
    this.#session = null
    cancelAnimationFrame(this.#raf)
    this.#raf = 0
    this.host.draw(null)
    if (session.from !== null) this.host.release(session.from)
    if (session.to !== null) this.host.release(session.to)
    const queued = this.#queued
    this.#queued = null
    if (queued !== null && !this.#destroyed) setTimeout(() => this.turn(queued), 0)
  }

  #schedule() {
    if (!this.#raf && !this.#destroyed) this.#raf = requestAnimationFrame(this.#frame)
  }

  #frame = () => {
    this.#raf = 0
    const session = this.#session
    if (!session) return this.#drawPress(now())
    const t = now()
    for (const key of KEYS) if (session.tweens[key]?.done(t)) delete session.tweens[key]
    this.#render(t)
    this.#check(session)
    if (this.#session !== session) return
    const moving = Object.keys(session.tweens).length > 0
    // The mark under the finger fades in, spins, then fades out once the page lifted.
    const marking =
      session.outcome !== 'refused' &&
      (session.liftedAt === null || t < session.liftedAt + TOUCH_FADE)
    if (moving || marking || (session.finishAt !== null && t < session.finishAt)) this.#schedule()
  }

  #colors(): CurlColors {
    const [r, g, b, a] = this.host.paper()
    return {
      front: [1, 1, 1, 1],
      backNear: [r, g, b, a * 0.75],
      backFar: [r * 0.96, g * 0.96, b * 0.96, a * 0.85],
      shadow: [r * 0.2, g * 0.2, b * 0.2, a * 0.4],
    }
  }

  /**
   * The mark under the finger: a dot from the touch (press), a spinner past SPINNER_DELAY,
   * fading out once the page lifts. A turn on its own (the footer's arrows) shows only the spinner,
   * in the middle of the page.
   */
  #touch(session: Session<C>, t: number): CurlBookTouch | undefined {
    if (session.outcome === 'refused' || session.complete === false) return undefined
    const location: Point = session.location ?? [this.#width / 2, this.#height / 2]
    const waited = (session.liftedAt ?? t) - session.startedAt
    const shownAfter = session.location ? 0 : SPINNER_DELAY
    let opacity = Math.min(Math.max((waited - shownAfter) / TOUCH_FADE, 0), 1)
    if (session.liftedAt !== null) opacity *= Math.max(1 - (t - session.liftedAt) / TOUCH_FADE, 0)
    if (opacity <= 0) return undefined
    const spin =
      waited >= SPINNER_DELAY ? (t - session.startedAt) * SPINNER_SPEED * 2 * Math.PI : null
    return { x: location[0], y: location[1], opacity, spin }
  }

  /** The mark of a finger down on the reader, before any turn. */
  #drawPress(t: number) {
    const press = this.#press
    if (!press) return
    // Held still: a verse is being pressed, not a page turned.
    const releasedAt =
      press.releasedAt ?? (t - press.at > PRESS_HOLD ? press.at + PRESS_HOLD : null)
    let opacity = Math.min((t - press.at) / TOUCH_FADE, 1)
    if (releasedAt !== null) opacity = Math.min(opacity, 1 - (t - releasedAt) / TOUCH_FADE)
    if (opacity <= 0 && releasedAt !== null) {
      this.#press = null
      this.host.draw(null)
      return
    }
    const [x, y] = press.location
    this.host.draw({ flat: [], layers: () => {}, touch: { x, y, opacity, spin: null } })
    this.#schedule()
  }

  /** The way the page's edge travels as it turns: leftwards (-1) or rightwards (1). */
  #toward(session: Session<C>) {
    return session.direction === 0 ? -1 : 1
  }

  /** Points the finger went the page's way since it took it: nothing if it went back. */
  #moved(session: Session<C>) {
    if (!session.grab || !session.location) return 0
    return Math.max((session.location[0] - session.grab[0]) * this.#toward(session), 0)
  }

  /**
   * The inputs of a page dragged before what it uncovers is there: its edge, not the finger, lifts,
   * ever less as the finger goes on (resist); let go, it springs back flat. Null when it lies flat
   * all along (a turn on its own, the finger not on it yet).
   */
  #early(session: Session<C>, t: number): CurlInputs | null {
    if (session.animated || session.location === null) return null
    // On a single page, going back brings a sheet down over the page rather than lifting it: before
    // its words are there that sheet would be blank, so the page stays flat and only the mark shows.
    if (!this.#spread && session.direction !== 0) return null
    const out = { time: 0, radius: 0, angle: 0 }
    if (session.dragging) {
      const lifted = resist(this.#moved(session), this.#driver.distanceToTravel())
      if (lifted > 2 && session.resistedSince === null) session.resistedSince = t
      // The edge lies on the side the page leaves from: the right going left, the left going right.
      const edge = session.direction === 0 ? this.#width : 0
      const at: Point = [edge + this.#toward(session) * lifted, session.location[1]]
      const inputs = this.#driver.inputsAt(session.state, at)
      // A few points from flat, the curl comes in gently rather than at its first step.
      const share = Math.min(lifted / RESIST_BLEND, 1)
      for (const key of KEYS) {
        const [start] = this.#driver.range(session.state, key)
        out[key] = start + (Math.fround(inputs[key]) - start) * share
      }
      return out
    }
    if (session.held === null) return null
    const held = session.held
    for (const key of KEYS) {
      const [start] = this.#driver.range(session.state, key)
      // Let go to turn, it stays where it was held until the page comes (#settle).
      const rest = session.complete ? held[key] : start
      out[key] = session.tweens[key]?.value(t, rest) ?? rest
    }
    return out
  }

  #render(t = now()) {
    const session = this.#session
    if (!session) return
    // Until the page is pictured, only the mark under the finger shows.
    if (!session.from) {
      const touch = this.#touch(session, t)
      if (touch) this.host.draw({ flat: [], layers: () => {}, touch })
      return
    }
    const { from, to, forward } = session
    const w = this.#width
    const touch = this.#touch(session, t)
    // Until the reader has turned under it, the page lies still, or lifts a little under the
    // finger, resisting, over paper.
    const early = to === null ? this.#early(session, t) : null
    if (to === null) session.held = early
    if (to === null && !early) {
      this.host.draw({
        flat: [{ page: { capture: from, x: 0, width: w }, x: 0 }],
        layers: () => {},
        touch,
      })
      return
    }
    const half = w / 2
    const page = (capture: C | null, x: number, width: number): CurlBookPage<C> => ({
      capture,
      x,
      width,
    })
    const frame = this.#driver.pageFrame(session.direction)
    const colors = this.#colors()
    const p = early ?? presentation(session, t)
    const layers: {
      page: CurlBookPage<C>
      front: boolean
      back: boolean
      flip: boolean
      colors: CurlColors
    }[] = []
    let flat: { page: CurlBookPage<C>; x: number }[]
    if (this.#spread) {
      // Forward, the right-hand page turns, the next spread's left-hand page on its back; back,
      // the left-hand page turns, the previous spread's right-hand page on its back.
      flat = forward
        ? [
            { page: page(from, 0, half), x: 0 },
            { page: page(to, half, half), x: half },
          ]
        : [
            { page: page(to, 0, half), x: 0 },
            { page: page(from, half, half), x: half },
          ]
      layers.push({
        page: forward ? page(from, half, half) : page(from, 0, half),
        front: true,
        back: false,
        flip: false,
        colors,
      })
      layers.push({
        page: forward ? page(to, 0, half) : page(to, half, half),
        front: false,
        back: true,
        flip: true,
        colors: { ...colors, backNear: [1, 1, 1, 0] },
      })
    } else {
      // One page at a time: it shows its own back. Forward, it curls away from the next page;
      // back, the previous page comes down over it.
      flat = [{ page: page(forward ? to : from, 0, w), x: 0 }]
      layers.push({
        page: page(forward ? from : to, 0, w),
        front: true,
        back: true,
        flip: false,
        colors,
      })
    }
    this.host.draw({
      flat,
      touch,
      layers: draw => {
        for (const layer of layers) {
          const mesh = buildCurlMesh({
            width: frame[2],
            height: frame[3],
            pixelRatio: this.#pixelRatio,
            time: p.time,
            angle: p.angle,
            radius: p.radius,
            front: layer.front,
            back: layer.back,
            colors: layer.colors,
          })
          draw(mesh, {
            page: layer.page,
            frame,
            pixelRatio: this.#pixelRatio,
            flip: layer.flip,
          })
        }
      },
    })
  }
}

function presentation(session: Session<unknown>, t: number): CurlInputs {
  const out = { time: 0, radius: 0, angle: 0 }
  for (const key of KEYS) {
    const tween = session.tweens[key]
    out[key] = tween ? tween.value(t, session.model[key]) : session.model[key]
  }
  return out
}

const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

/**
 * Points a page held back lifts for `x` points the finger asked of it, over a turn of `travel`
 * points: at first about half of it, then ever less, never past RESIST_CEILING of the travel
 * (iOS's rubber band).
 */
export const resist = (x: number, travel: number) => {
  const ceiling = RESIST_CEILING * travel
  return x <= 0 || ceiling <= 0 ? 0 : ceiling * (1 - 1 / ((x * RESIST_STIFFNESS) / ceiling + 1))
}
