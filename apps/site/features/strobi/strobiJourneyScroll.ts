import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/** Where the journey stands: the scene on stage and how far it has played, from 0 to 1. */
export type StrobiJourneyPosition = { scene: number; progress: number }

export const STROBI_JOURNEY_EVENT = 'strobi-journey'

/**
 * The scroll the journey takes when it is pinned (a wide window, motion allowed). Each scene
 * holds while it plays (the question types itself, the answer writes itself) for its share of
 * the scroll, then the track slides to the next one.
 */
export const STROBI_JOURNEY_MEDIA = '(min-width: 901px) and (prefers-reduced-motion: no-preference)'

/** The share of scroll each scene holds; the answer and the lists take longer. */
const HOLDS = [1, 1.7, 1, 1.5, 1.2, 0.8]
const MOVE = 0.55
/** One unit of the shares above, in window heights. */
const UNIT_OF_HEIGHT = 0.38

/** The slide from one scene to the next eases in and out (power2.inOut), with no GSAP call at
 * load: the module is also read by the server. */
const easeMove = (time: number) =>
  time < 0.5 ? 2 * time * time : 1 - Math.pow(-2 * time + 2, 2) / 2

/** Where each pinned journey last stood, for a component that starts listening late. */
export const strobiJourneyPositions = new WeakMap<HTMLElement, StrobiJourneyPosition>()

/** How to reach a scene of a pinned journey: the steps beside Strobi scroll there. */
export const strobiJourneyJumps = new WeakMap<HTMLElement, (scene: number) => void>()

/**
 * Pin the journey whose root is given, slide its track and tell the root where it stands with
 * `STROBI_JOURNEY_EVENT`. Call it inside a `gsap.matchMedia` context for `STROBI_JOURNEY_MEDIA`,
 * in page order with the other pinned sections, so that it is undone with them.
 */
export function pinStrobiJourney(root: HTMLElement, { top = 0 }: { top?: number } = {}) {
  const track = root.querySelector<HTMLElement>('[data-strobi-track]')
  const panels = gsap.utils.toArray<HTMLElement>('[data-strobi-panel]', root)
  if (!track || panels.length === 0) return
  const scenes = Math.min(panels.length, HOLDS.length)
  const holds = HOLDS.slice(0, scenes)
  const total = holds.reduce((sum, hold) => sum + hold, 0) + MOVE * (scenes - 1)

  let offsets: number[] = []
  const measure = () => {
    const first = panels[0]?.offsetLeft ?? 0
    offsets = panels.map(panel => panel.offsetLeft - first)
  }
  measure()

  const setX = gsap.quickSetter(track, 'x', 'px')
  let told = ''
  const tell = (position: StrobiJourneyPosition) => {
    const key = `${position.scene}:${Math.round(position.progress * 200)}`
    if (key === told) return
    told = key
    strobiJourneyPositions.set(root, position)
    root.dispatchEvent(new CustomEvent(STROBI_JOURNEY_EVENT, { detail: position }))
  }

  const place = (time: number) => {
    let left = time
    for (let scene = 0; scene < scenes; scene += 1) {
      const hold = holds[scene] ?? 1
      if (left <= hold || scene === scenes - 1) {
        setX(-(offsets[scene] ?? 0))
        tell({ scene, progress: Math.min(1, Math.max(0, left / hold)) })
        return
      }
      left -= hold
      if (left < MOVE) {
        const moved = easeMove(left / MOVE)
        const from = offsets[scene] ?? 0
        const to = offsets[scene + 1] ?? from
        setX(-(from + (to - from) * moved))
        tell(moved < 0.5 ? { scene, progress: 1 } : { scene: scene + 1, progress: 0 })
        return
      }
      left -= MOVE
    }
  }

  const clock = { time: 0 }
  const tween = gsap.to(clock, {
    time: total,
    ease: 'none',
    onUpdate: () => place(clock.time),
    scrollTrigger: {
      trigger: root,
      start: `top ${top}px`,
      end: () => `+=${Math.round(total * UNIT_OF_HEIGHT * window.innerHeight)}`,
      pin: true,
      // The page's own smoothing (Lenis) already eases the scroll: a delay of the track on top of
      // it reads as lag, and anticipating the pin made the section jump as it took.
      scrub: true,
      invalidateOnRefresh: true,
      onRefresh: () => {
        measure()
        place(clock.time)
      },
    },
  })
  place(0)

  strobiJourneyJumps.set(root, scene => {
    const trigger = tween.scrollTrigger
    if (!trigger) return
    // Near the end of the scene's hold, where what it shows is complete.
    const before = holds.slice(0, scene).reduce((sum, hold) => sum + hold, 0) + MOVE * scene
    const time = Math.min(total, before + (holds[scene] ?? 1) * (scene === 0 ? 0 : 0.98))
    window.scrollTo({ top: trigger.start + (time / total) * (trigger.end - trigger.start), behavior: 'smooth' })
  })
}
