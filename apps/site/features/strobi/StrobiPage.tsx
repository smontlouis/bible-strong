import { useEffect, useRef, useState } from 'react'
import SiteLink from '@/components/SiteLink'
import { useCurrentLocale } from '@/locales'
import { buildBibleIntroductionPath } from '../bible/bibleRoutes'
import { DOWNLOAD_PATHS } from '../download/downloadMessages'
import ResourceShell from '../resources/ResourceShell'
import StrobiCharacter from './StrobiCharacter'
import StrobiConversation from './StrobiConversation'
import StrobiShowcase from './StrobiShowcase'
import { STROBI_PATHS, STROBI_WEB_APP_URL, strobiMessages } from './strobiMessages'

/** Where Strobi looks while the pointer rests on an element: from its own centre, -1 to 1. */
const lookTowards = (from: Element | null, to: Element | null): [number, number] | null => {
  if (!from || !to) return null
  const a = from.getBoundingClientRect()
  const b = to.getBoundingClientRect()
  const dx = b.left + b.width / 2 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  const reach = Math.max(Math.hypot(dx, dy), 1)
  return [Math.max(-1, Math.min(1, dx / reach)), Math.max(-1, Math.min(1, -dy / reach))]
}

/** Seen once, the element says so: its Strobi greets the reader. */
function useSeenOnce<T extends Element>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element || seen) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setSeen(true)
      },
      { threshold: 0.6 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [seen])
  return [ref, seen] as const
}

export default function StrobiPage() {
  const language = useCurrentLocale()
  const t = strobiMessages(language)
  const heroStrobiRef = useRef<HTMLDivElement>(null)
  const askRef = useRef<HTMLAnchorElement>(null)
  const [heroLook, setHeroLook] = useState<[number, number] | null>(null)
  const [heroState, setHeroState] = useState('waking')
  const [closingRef, closingSeen] = useSeenOnce<HTMLElement>()
  const [closingCheer, setClosingCheer] = useState(false)
  useEffect(() => {
    if (!closingSeen) return
    setClosingCheer(true)
    const timer = setTimeout(() => setClosingCheer(false), 2600)
    return () => clearTimeout(timer)
  }, [closingSeen])

  // It wakes as the page opens, then waits.
  useEffect(() => {
    const timer = setTimeout(() => setHeroState('idle'), 1600)
    return () => clearTimeout(timer)
  }, [])

  const pointAtAsk = (on: boolean) => {
    setHeroLook(on ? lookTowards(heroStrobiRef.current, askRef.current) : null)
    setHeroState(on ? 'excited' : 'idle')
  }

  const introduction = buildBibleIntroductionPath({
    versionId: language === 'fr' ? 'LSG' : 'KJV',
    book: 43,
  })

  return (
    <ResourceShell
      alternatePath={STROBI_PATHS[language === 'fr' ? 'en' : 'fr']}
      appUrl={STROBI_WEB_APP_URL}
      wide
    >
      <div className="strobi-page">
        <section className="strobi-hero">
          <div className="strobi-hero__copy">
            <p className="strobi-eyebrow">{t.eyebrow}</p>
            <h1>{t.title}</h1>
            <p className="strobi-hero__intro">{t.intro}</p>
            <div className="strobi-actions">
              <a
                ref={askRef}
                className="strobi-button"
                href={STROBI_WEB_APP_URL}
                onPointerEnter={() => pointAtAsk(true)}
                onPointerLeave={() => pointAtAsk(false)}
                onFocus={() => pointAtAsk(true)}
                onBlur={() => pointAtAsk(false)}
              >
                {t.ask}
              </a>
              <SiteLink className="strobi-link" href={DOWNLOAD_PATHS[language]}>
                {t.download} <span aria-hidden="true">→</span>
              </SiteLink>
            </div>
          </div>
          <div className="strobi-hero__stage" ref={heroStrobiRef}>
            <div className="strobi-hero__halo" aria-hidden="true" />
            <StrobiCharacter
              size="min(340px, 72vw)"
              state={heroState}
              lookAt={heroLook}
              followPointer
              interactive
              label={t.pet}
              className="strobi-hero__character"
            />
            <div className="strobi-hero__shadow" aria-hidden="true" />
          </div>
        </section>

        <section className="strobi-section strobi-demo">
          <div className="strobi-demo__copy">
            <p className="strobi-eyebrow">{t.demo.eyebrow}</p>
            <h2>{t.demo.title}</h2>
            <p>{t.demo.body}</p>
          </div>
          <StrobiConversation language={language} />
        </section>

        <StrobiShowcase scenes={t.abilities.scenes} label={t.abilities.title}>
          <h2>{t.abilities.title}</h2>
          <p>{t.abilities.body}</p>
        </StrobiShowcase>

        <StrobiShowcase scenes={t.reading.scenes} label={t.reading.title} mirrored>
          <h2>{t.reading.title}</h2>
          <p>{t.reading.body}</p>
          <SiteLink className="strobi-link strobi-showcase__example" href={introduction}>
            {t.reading.example} <span aria-hidden="true">→</span>
          </SiteLink>
        </StrobiShowcase>

        <section className="strobi-section strobi-plans">
          <div className="strobi-section__head">
            <h2>{t.plans.title}</h2>
          </div>
          <div className="strobi-plans__grid">
            <article className="strobi-plan">
              <h3>{t.plans.free.title}</h3>
              <p>{t.plans.free.body}</p>
            </article>
            <article className="strobi-plan strobi-plan--premium">
              <h3>{t.plans.premium.title}</h3>
              <p>{t.plans.premium.body}</p>
            </article>
          </div>
          <p className="strobi-muted">{t.plans.account}</p>
        </section>

        <section className="strobi-section strobi-trust">
          <h2>{t.trust.title}</h2>
          <p>{t.trust.body}</p>
        </section>

        <section className="strobi-closing" ref={closingRef}>
          <StrobiCharacter
            size={150}
            state={closingCheer ? 'celebrate' : 'idle'}
            followPointer
            interactive
            label={t.pet}
            className="strobi-closing__character"
          />
          <h2>{t.closing.title}</h2>
          <p>{t.closing.body}</p>
          <div className="strobi-actions strobi-actions--center">
            <a className="strobi-button" href={STROBI_WEB_APP_URL}>
              {t.ask}
            </a>
            <SiteLink className="strobi-link" href={DOWNLOAD_PATHS[language]}>
              {t.download} <span aria-hidden="true">→</span>
            </SiteLink>
          </div>
        </section>
      </div>
    </ResourceShell>
  )
}
