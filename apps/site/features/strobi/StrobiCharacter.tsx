import { useEffect, useRef, type CSSProperties } from 'react'
import type { AvatarController } from '@bible-strong/avatar-web'
import strobiDefinition from './strobi.avatar.json'

export type { AvatarController as StrobiController }

/** Reactions of a touched Strobi, each with the gesture laid over it. */
const REACTIONS: { state: string; gesture: 'spin' | 'bounce' | 'nod' }[] = [
  { state: 'happy', gesture: 'bounce' },
  { state: 'laughing', gesture: 'nod' },
  { state: 'playful', gesture: 'spin' },
  { state: 'excited', gesture: 'bounce' },
  { state: 'proud', gesture: 'nod' },
  { state: 'celebrate', gesture: 'spin' },
]

/** Touched this many times in a short while, Strobi gets dizzy. */
const DIZZY_AFTER = 6
const DIZZY_WINDOW_MS = 4000
const REACTION_MS = 1900
/** Left alone, Strobi grows drowsy, then falls asleep; the reader coming back wakes it. */
const DROWSY_AFTER_MS = 25_000
const ASLEEP_AFTER_MS = 40_000

/**
 * Strobi, drawn by `@bible-strong/avatar-web` once the page runs in the browser: the server
 * leaves its box empty, at its size, so that nothing moves when it appears. The page sets what
 * it plays through `state`, `lookAt` and `face`, or through the controller it receives.
 *
 * `interactive` makes it a button: touched, it reacts (spins, laughs, bounces); left alone, it
 * dozes off, and wakes when the reader moves again.
 */
export default function StrobiCharacter({
  size,
  state = 'idle',
  face,
  lookAt = null,
  followPointer = false,
  settleAfterMs = 0,
  interactive = false,
  label,
  className,
  style,
  onController,
}: {
  /** Pixels, or a CSS length such as `min(320px, 70vw)`. */
  size: number | string
  state?: string
  face?: string
  lookAt?: readonly [number, number] | null
  followPointer?: boolean
  settleAfterMs?: number
  interactive?: boolean
  /** The accessible name: of the button when interactive, of the picture otherwise. */
  label: string
  className?: string
  style?: CSSProperties
  onController?: (controller: AvatarController | null) => void
}) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const controllerRef = useRef<AvatarController | null>(null)
  // What the page asks for, read by the timers without restarting them.
  const asked = useRef({ state, face, lookAt })
  asked.current = { state, face, lookAt }
  const reaction = useRef<{ until: number; touches: number[]; timer?: ReturnType<typeof setTimeout> }>(
    { until: 0, touches: [] }
  )
  const resting = useRef<'awake' | 'drowsy' | 'asleep'>('awake')

  useEffect(() => {
    let cancelled = false
    let controller: AvatarController | null = null
    void import('@bible-strong/avatar-web').then(({ createAvatar }) => {
      const box = boxRef.current
      if (cancelled || !box) return
      controller = createAvatar(box, {
        character: strobiDefinition,
        state: asked.current.state,
        face: asked.current.face,
        lookAt: asked.current.lookAt,
        followPointer,
        settleAfterMs,
        size: '100%',
        ariaLabel: label,
      })
      controllerRef.current = controller
      onController?.(controller)
    })
    return () => {
      cancelled = true
      controller?.destroy()
      controllerRef.current = null
      onController?.(null)
    }
    // Drawn once; what changes afterwards goes through the controller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (Date.now() < reaction.current.until || resting.current !== 'awake') return
    controllerRef.current?.setState(state)
  }, [state])
  useEffect(() => {
    controllerRef.current?.setFace(face ?? null)
  }, [face])
  useEffect(() => {
    controllerRef.current?.setLookAt(lookAt)
  }, [lookAt])
  useEffect(() => {
    controllerRef.current?.setFollowPointer(followPointer)
  }, [followPointer])

  // Left alone, it dozes off; any sign of the reader wakes it.
  useEffect(() => {
    if (!interactive) return
    let drowsy: ReturnType<typeof setTimeout>
    let asleep: ReturnType<typeof setTimeout>
    const plan = () => {
      clearTimeout(drowsy)
      clearTimeout(asleep)
      drowsy = setTimeout(() => {
        resting.current = 'drowsy'
        controllerRef.current?.setState('drowsy')
      }, DROWSY_AFTER_MS)
      asleep = setTimeout(() => {
        resting.current = 'asleep'
        controllerRef.current?.setState('sleeping')
      }, ASLEEP_AFTER_MS)
    }
    let last = 0
    const wake = () => {
      const now = Date.now()
      if (now - last < 400) return
      last = now
      if (resting.current === 'asleep') {
        controllerRef.current?.setState('waking')
        setTimeout(() => controllerRef.current?.setState(asked.current.state), 1400)
      } else if (resting.current === 'drowsy') {
        controllerRef.current?.setState(asked.current.state)
      }
      resting.current = 'awake'
      plan()
    }
    plan()
    const events = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel'] as const
    events.forEach(name => window.addEventListener(name, wake, { passive: true }))
    return () => {
      clearTimeout(drowsy)
      clearTimeout(asleep)
      events.forEach(name => window.removeEventListener(name, wake))
    }
  }, [interactive])

  useEffect(() => () => clearTimeout(reaction.current.timer), [])

  const react = () => {
    const controller = controllerRef.current
    if (!controller) return
    const now = Date.now()
    const touches = [...reaction.current.touches.filter(at => now - at < DIZZY_WINDOW_MS), now]
    const dizzy = touches.length >= DIZZY_AFTER
    const next = dizzy
      ? { state: 'confused', gesture: 'spin' as const }
      : REACTIONS[Math.floor(Math.random() * REACTIONS.length)]
    controller.setState(next.state)
    controller.poke(next.gesture, next.gesture === 'spin' ? 1 : undefined)
    clearTimeout(reaction.current.timer)
    reaction.current = {
      touches: dizzy ? [] : touches,
      until: now + REACTION_MS,
      timer: setTimeout(() => controllerRef.current?.setState(asked.current.state), REACTION_MS),
    }
  }

  // The outer element carries the name; the drawing inside is hidden from assistive technology.
  const box = <span ref={boxRef} className="strobi-character__box" aria-hidden="true" />
  const boxStyle = {
    ...style,
    '--strobi-size': typeof size === 'number' ? `${size}px` : size,
  } as CSSProperties
  if (!interactive)
    return (
      <span
        className={`strobi-character ${className ?? ''}`}
        style={boxStyle}
        role="img"
        aria-label={label}
      >
        {box}
      </span>
    )
  return (
    <button
      type="button"
      className={`strobi-character strobi-character--interactive ${className ?? ''}`}
      style={boxStyle}
      aria-label={label}
      onClick={react}
    >
      {box}
    </button>
  )
}
