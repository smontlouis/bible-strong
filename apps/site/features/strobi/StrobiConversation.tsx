import { useEffect, useMemo, useRef, useState } from 'react'
import SiteLink from '@/components/SiteLink'
import { buildBibleVersePath } from '../bible/bibleRoutes'
import type { ResourceLanguage } from '../resources/publicSite'
import { buildStrongPath } from '../strong/strongRoutes'
import StrobiCharacter from './StrobiCharacter'
import { strobiMessages, type AnswerPart } from './strobiMessages'

type Phase = 'ready' | 'listening' | 'thinking' | 'answering' | 'done'

/** The version the answer's verses open in, by the language of the page. */
const VERSION_OF_LANGUAGE: Record<ResourceLanguage, string> = { fr: 'LSG', en: 'KJV' }

const LISTEN_MS = 500
const THINK_MS = 1700
const WORD_MS = 42

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** What Strobi plays at each moment of the conversation. */
const STATE_OF_PHASE: Record<Phase, string> = {
  ready: 'idle',
  listening: 'listening',
  thinking: 'searching',
  answering: 'streaming',
  done: 'happy',
}

/** The answer as tokens: each word of a text stays a token, a reference is one. */
type Token = { part: AnswerPart; text: string }

const tokensOf = (answer: AnswerPart[]): Token[] =>
  answer.flatMap((part): Token[] =>
    'text' in part
      ? (part.text.match(/\S+\s*|\s+/gu) ?? []).map(text => ({ part, text }))
      : [{ part, text: '' }]
  )

/**
 * The conversation of the Strobi page: the reader sends the question the app's onboarding asks,
 * Strobi listens, searches, then writes its answer word by word, with its references as links
 * to the site's pages. Nothing is sent anywhere: the answer is the app's own, written in advance.
 */
export default function StrobiConversation({ language }: { language: ResourceLanguage }) {
  const t = strobiMessages(language).demo
  const [phase, setPhase] = useState<Phase>('ready')
  const [shown, setShown] = useState(0)
  const [inView, setInView] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const tokens = useMemo(() => tokensOf(t.answer), [t.answer])
  const versionId = VERSION_OF_LANGUAGE[language]

  // Seen for the first time, Strobi turns to the question, waiting for it.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.5 }
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const reduce = prefersReducedMotion()
    if (phase === 'listening') {
      const timer = setTimeout(() => setPhase('thinking'), reduce ? 0 : LISTEN_MS)
      return () => clearTimeout(timer)
    }
    if (phase === 'thinking') {
      const timer = setTimeout(() => setPhase('answering'), reduce ? 0 : THINK_MS)
      return () => clearTimeout(timer)
    }
    if (phase === 'answering') {
      if (reduce || shown >= tokens.length) {
        setShown(tokens.length)
        setPhase('done')
        return
      }
      const timer = setTimeout(() => setShown(count => count + 1), WORD_MS)
      return () => clearTimeout(timer)
    }
  }, [phase, shown, tokens.length])

  // Glad of its answer for a moment, then at rest.
  const [glad, setGlad] = useState(false)
  useEffect(() => {
    if (phase !== 'done') return
    setGlad(true)
    const timer = setTimeout(() => setGlad(false), 2600)
    return () => clearTimeout(timer)
  }, [phase])

  const ask = () => {
    setShown(0)
    setPhase('listening')
  }

  const asked = phase !== 'ready'
  const answering = phase === 'answering' || phase === 'done'
  // Before the question, it looks down at the composer; then at the reader.
  const lookAt = !asked && inView ? ([-0.2, -0.75] as const) : null

  const renderPart = (token: Token, index: number) => {
    const { part } = token
    if ('text' in part) return <span key={index}>{token.text}</span>
    if ('strong' in part)
      return (
        <SiteLink
          key={index}
          className="strobi-ref strobi-ref--strong"
          href={buildStrongPath(language, part.strong)}
        >
          {part.strong}
        </SiteLink>
      )
    return (
      <SiteLink
        key={index}
        className="strobi-ref"
        href={buildBibleVersePath({ versionId, ...part.verse })}
      >
        {part.verse.label}
      </SiteLink>
    )
  }

  const sources = t.answer.filter(part => !('text' in part))

  return (
    <div className="strobi-chat" ref={rootRef} data-phase={phase}>
      <div className="strobi-chat__head">
        <StrobiCharacter
          size={56}
          state={phase === 'done' && !glad ? 'idle' : STATE_OF_PHASE[phase]}
          lookAt={lookAt}
          label="Strobi"
          className="strobi-chat__avatar"
        />
        <div>
          <p className="strobi-chat__name">Strobi</p>
          <p className="strobi-chat__context">{t.reading}</p>
        </div>
      </div>

      <div className="strobi-chat__thread" aria-live="polite">
        {asked && <p className="strobi-bubble strobi-bubble--reader">{t.question}</p>}
        {phase === 'thinking' && (
          <p className="strobi-chat__status">
            <span className="strobi-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {t.thinking}
          </p>
        )}
        {answering && (
          <div className="strobi-bubble strobi-bubble--strobi">
            <p className="strobi-bubble__label">{t.answerLabel}</p>
            <p className="strobi-bubble__text">
              {tokens.slice(0, shown).map(renderPart)}
              {phase === 'answering' && <span className="strobi-caret" aria-hidden="true" />}
            </p>
          </div>
        )}
        {phase === 'done' && (
          <div className="strobi-chat__sources">
            <p>{t.sources}</p>
            <ul>
              {sources.map((part, index) => (
                <li key={index}>
                  {'strong' in part ? (
                    <SiteLink
                      className="strobi-ref strobi-ref--strong"
                      href={buildStrongPath(language, part.strong)}
                    >
                      {part.strong}
                    </SiteLink>
                  ) : 'verse' in part ? (
                    <SiteLink
                      className="strobi-ref"
                      href={buildBibleVersePath({ versionId, ...part.verse })}
                    >
                      {part.verse.label}
                    </SiteLink>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {phase === 'ready' ? (
        <div className="strobi-composer">
          <span className="strobi-composer__text">{t.question}</span>
          <button type="button" className="strobi-composer__send" onClick={ask} aria-label={t.send}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      ) : (
        <div className="strobi-chat__foot">
          <p>{t.caution}</p>
          {phase === 'done' && (
            <button type="button" className="strobi-again" onClick={ask}>
              {t.again}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
