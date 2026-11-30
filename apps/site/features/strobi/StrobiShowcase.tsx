import { useEffect, useRef, useState, type ReactNode } from 'react'
import StrobiCharacter from './StrobiCharacter'
import type { StrobiScene } from './strobiMessages'

/** How long each scene plays while the reader lets it run. */
const SCENE_MS = 3000
/** After the reader picks a scene, it holds this long before running on. */
const HOLD_AFTER_PICK_MS = 9000

/**
 * A stage where one large Strobi plays what it does, beside the labels that say it. The scenes
 * run one after the other while the stage is in view; pointing at a label, or choosing it, shows
 * that scene and holds it. Nothing runs for a reader who asked for less motion: the first scene
 * stays until another is chosen.
 */
export default function StrobiShowcase({
  scenes,
  label,
  mirrored = false,
  children,
}: {
  scenes: StrobiScene[]
  /** The accessible name of the list of scenes. */
  label: string
  /** Strobi on the left, the words on the right. */
  mirrored?: boolean
  /** The heading of the section, above the labels. */
  children: ReactNode
}) {
  const rootRef = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const [inView, setInView] = useState(false)
  const [heldUntil, setHeldUntil] = useState(0)
  const [hovering, setHovering] = useState(false)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.45 }
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!inView || hovering) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const wait = Math.max(SCENE_MS, heldUntil - Date.now())
    const timer = setTimeout(() => setActive(index => (index + 1) % scenes.length), wait)
    return () => clearTimeout(timer)
  }, [inView, hovering, active, heldUntil, scenes.length])

  const pick = (index: number) => {
    setActive(index)
    setHeldUntil(Date.now() + HOLD_AFTER_PICK_MS)
  }

  const scene = scenes[active] ?? scenes[0]
  // The bar under the playing label fills in the time its scene has left.
  const sceneMs = Math.max(SCENE_MS, heldUntil - Date.now())

  return (
    <section
      ref={rootRef}
      className={`strobi-showcase${mirrored ? ' strobi-showcase--mirrored' : ''}`}
    >
      <div className="strobi-showcase__words">
        {children}
        <ul
          className="strobi-showcase__list"
          aria-label={label}
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
        >
          {scenes.map((item, index) => (
            <li key={item.label}>
              <button
                type="button"
                className="strobi-showcase__item"
                aria-pressed={index === active}
                onPointerEnter={() => pick(index)}
                onFocus={() => pick(index)}
                onClick={() => pick(index)}
              >
                <span className="strobi-showcase__progress" aria-hidden="true">
                  {index === active && inView && !hovering && (
                    <i key={`${active}-${heldUntil}`} style={{ animationDuration: `${sceneMs}ms` }} />
                  )}
                </span>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="strobi-showcase__stage">
        <div className="strobi-hero__halo" aria-hidden="true" />
        <StrobiCharacter size="min(300px, 64vw)" state={scene.state} label="Strobi" />
      </div>
    </section>
  )
}
