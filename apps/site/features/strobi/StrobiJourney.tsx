import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import SiteLink from '@/components/SiteLink'
import { buildBibleIntroductionPath, buildBibleVersePath } from '../bible/bibleRoutes'
import { DOWNLOAD_PATHS } from '../download/downloadMessages'
import type { ResourceLanguage } from '../resources/publicSite'
import { buildStrongPath } from '../strong/strongRoutes'
import StrobiCharacter from './StrobiCharacter'
import {
  STROBI_JOURNEY_EVENT,
  STROBI_JOURNEY_MEDIA,
  strobiJourneyJumps,
  strobiJourneyPositions,
  type StrobiJourneyPosition,
} from './strobiJourneyScroll'
import {
  STROBI_PATHS,
  STROBI_WEB_APP_URL,
  strobiMessages,
  type AnswerPart,
  type StrobiScene,
  type StrobiVerse,
} from './strobiMessages'

const SCENES = 6
/** The version the journey's verses open in, by the language of the page. */
const VERSION_OF_LANGUAGE: Record<ResourceLanguage, string> = { fr: 'LSG', en: 'KJV' }
/** How long a scene plays when it is not driven by the scroll (a phone), in ms. */
const PLAY_MS = [2200, 4200, 2000, 5000, 4000, 1600]

const clamp = (value: number) => Math.min(1, Math.max(0, value))
/** The part of a scene's progress between `from` and `to`, from 0 to 1. */
const span = (progress: number, from: number, to: number) => clamp((progress - from) / (to - from))

/** The answer as tokens: each word of a text is one, a reference is one. */
type Token = { part: AnswerPart; text: string }
const tokensOf = (answer: AnswerPart[]): Token[] =>
  answer.flatMap((part): Token[] =>
    'text' in part
      ? (part.text.match(/\S+\s*|\s+/gu) ?? []).map(text => ({ part, text }))
      : [{ part, text: '' }]
  )

/** The item of a list scene on stage, and how far it has played. */
const listItem = (progress: number, count: number) => {
  const at = Math.min(count - 1, Math.floor(progress * count))
  return { index: at, fill: clamp(progress * count - at) }
}

/** What Strobi plays for a scene at a point of its progress. */
const strobiState = (
  scene: number,
  progress: number,
  lists: { abilities: StrobiScene[]; reading: StrobiScene[] }
): string => {
  switch (scene) {
    case 0:
      return progress < 0.8 ? 'curious' : 'listening'
    case 1:
      return progress < 0.2 ? 'searching' : progress < 0.94 ? 'streaming' : 'happy'
    case 2:
      return 'proud'
    case 3:
      return lists.abilities[listItem(progress, lists.abilities.length).index]?.state ?? 'idle'
    case 4:
      return lists.reading[listItem(progress, lists.reading.length).index]?.state ?? 'idle'
    default:
      return progress > 0.1 && progress < 0.75 ? 'celebrate' : 'happy'
  }
}

/** Where Strobi looks, beside the track: at the composer, then at what each scene shows. */
const strobiGaze = (scene: number): readonly [number, number] | null =>
  scene === 0 ? [0.55, -0.35] : scene === SCENES - 1 ? null : [0.5, -0.05]

/** The progress of every scene, from where the journey stands. */
const progressesAt = ({ scene, progress }: StrobiJourneyPosition) =>
  Array.from({ length: SCENES }, (_, index) => (index < scene ? 1 : index === scene ? progress : 0))

function Panel({
  index,
  active,
  title,
  children,
}: {
  index: number
  active: boolean
  title?: string
  children: ReactNode
}) {
  return (
    <section
      className={`strobi-panel${active ? ' is-active' : ''}`}
      data-strobi-panel={index}
      aria-label={title}
    >
      {title && <h3 className="strobi-panel__title">{title}</h3>}
      {children}
    </section>
  )
}

/**
 * Strobi's journey, the same on the home page and on its own page: the reader's question on
 * Abel, Strobi's answer written word by word, its sources, what it does, what it has prepared in
 * the reading, then the invitation to ask. On a wide window the scroll drives it: the section is
 * pinned and its track slides from scene to scene (`pinStrobiJourney`, called by the page). On a
 * phone, or for a reader who asked for less motion, the scenes follow each other down the page,
 * each played once it is seen, with a small Strobi kept in view.
 *
 * Strobi can be touched at any moment, and pointing at a line of a list makes it play that line.
 */
export default function StrobiJourney({
  language,
  id,
  moreLink = false,
  ctaClassName,
}: {
  language: ResourceLanguage
  id?: string
  /** On the home page, the invitation also leads to Strobi's own page. */
  moreLink?: boolean
  /** The solid button of the page it sits in. */
  ctaClassName: string
}) {
  const t = strobiMessages(language)
  const j = t.journey
  const rootRef = useRef<HTMLElement>(null)
  const [pinned, setPinned] = useState(false)
  const [active, setActive] = useState(0)
  const [progresses, setProgresses] = useState<number[]>(() => Array(SCENES).fill(0))
  const [pointed, setPointed] = useState<string | null>(null)
  const tokens = useMemo(() => tokensOf(j.answer), [j.answer])
  const versionId = VERSION_OF_LANGUAGE[language]

  useEffect(() => {
    const media = window.matchMedia(STROBI_JOURNEY_MEDIA)
    const follow = () => setPinned(media.matches)
    follow()
    media.addEventListener('change', follow)
    return () => media.removeEventListener('change', follow)
  }, [])

  // Pinned, the scroll tells where the journey stands.
  useEffect(() => {
    const root = rootRef.current
    if (!root || !pinned) return
    const show = (position: StrobiJourneyPosition) => {
      setActive(position.scene)
      setProgresses(progressesAt(position))
    }
    const listen = (event: Event) => show((event as CustomEvent<StrobiJourneyPosition>).detail)
    // The page may have pinned it, and placed it, before this listens (a reload mid-way).
    const last = strobiJourneyPositions.get(root)
    if (last) show(last)
    root.addEventListener(STROBI_JOURNEY_EVENT, listen)
    return () => root.removeEventListener(STROBI_JOURNEY_EVENT, listen)
  }, [pinned])

  // Down the page, each scene plays once it is seen, at its own pace.
  useEffect(() => {
    const root = rootRef.current
    if (!root || pinned) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const frames = new Map<number, number>()
    const play = (scene: number) => {
      if (frames.has(scene)) return
      if (reduce) {
        frames.set(scene, 0)
        setProgresses(current => current.map((value, index) => (index === scene ? 1 : value)))
        return
      }
      const start = performance.now()
      const step = (now: number) => {
        const progress = clamp((now - start) / (PLAY_MS[scene] ?? 2000))
        setProgresses(current => current.map((value, index) => (index === scene ? progress : value)))
        if (progress < 1) frames.set(scene, requestAnimationFrame(step))
      }
      frames.set(scene, requestAnimationFrame(step))
    }
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const scene = Number((entry.target as HTMLElement).dataset.strobiPanel)
          setActive(scene)
          play(scene)
        }
      },
      { threshold: 0.55 }
    )
    root.querySelectorAll('[data-strobi-panel]').forEach(panel => observer.observe(panel))
    return () => {
      observer.disconnect()
      frames.forEach(frame => cancelAnimationFrame(frame))
    }
  }, [pinned])

  // A line pointed at holds Strobi's state only within its scene.
  useEffect(() => setPointed(null), [active])

  const jump = (scene: number) => {
    const root = rootRef.current
    if (!root) return
    if (pinned) strobiJourneyJumps.get(root)?.(scene)
    else root.querySelector(`[data-strobi-panel="${scene}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const progressOf = (scene: number) => progresses[scene] ?? 0
  const state =
    pointed ?? strobiState(active, progressOf(active), { abilities: j.abilities, reading: j.reading })

  const verseLink = (verse: StrobiVerse, className = 'strobi-ref') => (
    <SiteLink className={className} href={buildBibleVersePath({ versionId, ...verse })}>
      {verse.label}
    </SiteLink>
  )
  const strongLink = (code: string) => (
    <SiteLink className="strobi-ref strobi-ref--strong" href={buildStrongPath(language, code)}>
      {code}
    </SiteLink>
  )

  // Scene 1: the question types itself.
  const typed = Math.round(span(progressOf(0), 0.1, 0.75) * j.question.length)
  const sent = progressOf(0) >= 0.8
  // Scene 2: Strobi searches, then writes.
  const answer = progressOf(1)
  const searching = answer > 0 && answer < 0.2
  const written = Math.round(span(answer, 0.2, 0.92) * tokens.length)

  const renderList = (scene: number, items: StrobiScene[]) => {
    const { index, fill } = listItem(progressOf(scene), items.length)
    const started = progressOf(scene) > 0
    return (
      <ul className="strobi-list" onPointerLeave={() => setPointed(null)}>
        {items.map((item, at) => (
          <li
            key={item.label}
            className={started && at === index ? 'is-current' : at < index ? 'is-done' : undefined}
            onPointerEnter={() => setPointed(item.state)}
          >
            {item.label}
            <span className="strobi-list__bar" aria-hidden="true">
              <i style={{ transform: `scaleX(${at < index ? 1 : at === index ? fill : 0})` }} />
            </span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section
      ref={rootRef}
      id={id}
      className={`strobi-journey${pinned ? ' is-pinned' : ''}`}
      aria-label={j.label}
    >
      <div className="strobi-journey__inner">
        <div className="strobi-journey__companion">
          <div className="strobi-journey__strobi">
            <div className="strobi-journey__halo" aria-hidden="true" />
            <StrobiCharacter
              size="var(--strobi-companion)"
              state={state}
              lookAt={pinned ? strobiGaze(active) : null}
              followPointer
              interactive
              label={t.pet}
            />
          </div>
          <ol className="strobi-steps">
            {j.steps.map((step, index) => (
              <li key={step}>
                <button
                  type="button"
                  className={index === active ? 'is-current' : index < active ? 'is-done' : undefined}
                  aria-current={index === active ? 'step' : undefined}
                  onClick={() => jump(index)}
                >
                  <span aria-hidden="true" />
                  {step}
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="strobi-journey__viewport">
          <div className="strobi-journey__track" data-strobi-track>
            <Panel index={0} active={active === 0}>
              <p className="strobi-eyebrow">{t.eyebrow}</p>
              <h2 className="strobi-panel__headline">{j.askTitle}</h2>
              <figure className="strobi-verse">
                <blockquote>
                  {j.verse.before}
                  <mark>{j.verse.word}</mark>
                  {j.verse.after}
                </blockquote>
                <figcaption>{j.reference}</figcaption>
              </figure>
              <div className={`strobi-composer${sent ? ' is-sent' : ''}`}>
                <span className="strobi-composer__text">
                  {j.question.slice(0, typed)}
                  <span className="strobi-composer__rest" aria-hidden="true">
                    {j.question.slice(typed)}
                  </span>
                </span>
                <span className="strobi-composer__send" role="img" aria-label={j.send}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </span>
              </div>
            </Panel>

            <Panel index={1} active={active === 1} title={j.answerTitle}>
              <div className="strobi-chat">
                <p className="strobi-bubble strobi-bubble--reader">{j.question}</p>
                <p className={`strobi-chat__status${searching ? ' is-visible' : ''}`} aria-hidden={!searching}>
                  <span className="strobi-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  {j.thinking}
                </p>
                <p className="strobi-answer">
                  <span className="strobi-answer__label">Strobi</span>
                  {tokens.map((token, index) => {
                    const shown = index < written
                    const { part } = token
                    const content =
                      'text' in part ? token.text : 'strong' in part ? strongLink(part.strong) : verseLink(part.verse)
                    return (
                      <span key={index} className={shown ? 'is-shown' : 'is-pending'}>
                        {content}
                      </span>
                    )
                  })}
                </p>
                <p className={`strobi-chat__caution${written >= tokens.length ? ' is-visible' : ''}`}>
                  {j.caution}
                </p>
              </div>
            </Panel>

            <Panel index={2} active={active === 2} title={j.sourcesTitle}>
              <ul className="strobi-sources">
                {j.sources.map((source, index) => {
                  const shown = progressOf(2) > index * 0.16
                  return (
                    <li key={index} className={shown ? 'is-shown' : 'is-pending'}>
                      {'strong' in source ? (
                        <SiteLink className="strobi-source" href={buildStrongPath(language, source.strong)}>
                          <span className="strobi-source__code">{source.strong}</span>
                          <span className="strobi-source__word" lang="he">
                            {source.word}
                          </span>
                          <span className="strobi-source__translit">{source.transliteration}</span>
                          <span className="strobi-source__meaning">{source.meaning}</span>
                        </SiteLink>
                      ) : (
                        <SiteLink
                          className="strobi-source strobi-source--verse"
                          href={buildBibleVersePath({ versionId, ...source.verse })}
                        >
                          <span className="strobi-source__code">{source.verse.label}</span>
                          <span className="strobi-source__text">{source.text}</span>
                        </SiteLink>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Panel>

            <Panel index={3} active={active === 3} title={j.abilitiesTitle}>
              {renderList(3, j.abilities)}
            </Panel>

            <Panel index={4} active={active === 4} title={j.readingTitle}>
              {renderList(4, j.reading)}
              <SiteLink
                className="strobi-link strobi-panel__example"
                href={buildBibleIntroductionPath({ versionId, book: 43 })}
              >
                {j.readingExample} <span aria-hidden="true">→</span>
              </SiteLink>
            </Panel>

            <Panel index={5} active={active === 5}>
              <h2 className="strobi-panel__headline">{j.finaleTitle}</h2>
              <p className="strobi-panel__body">{j.finaleBody}</p>
              <p className="strobi-panel__plans">{j.plans}</p>
              <div className="strobi-actions">
                <a className={ctaClassName} href={STROBI_WEB_APP_URL}>
                  {t.ask}
                </a>
                {moreLink ? (
                  <SiteLink className="strobi-link" href={STROBI_PATHS[language]}>
                    {t.more} <span aria-hidden="true">→</span>
                  </SiteLink>
                ) : (
                  <SiteLink className="strobi-link" href={DOWNLOAD_PATHS[language]}>
                    {t.download} <span aria-hidden="true">→</span>
                  </SiteLink>
                )}
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </section>
  )
}
