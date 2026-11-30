import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import SiteLink from '@/components/SiteLink'
import { useCurrentLocale } from '@/locales'
import { DOWNLOAD_PATHS } from '../download/downloadMessages'
import ResourceShell from '../resources/ResourceShell'
import StrobiCharacter from './StrobiCharacter'
import StrobiJourney from './StrobiJourney'
import { pinStrobiJourney, STROBI_JOURNEY_MEDIA } from './strobiJourneyScroll'
import { STROBI_PATHS, STROBI_WEB_APP_URL, strobiMessages } from './strobiMessages'

/** The height of the site's header, under which the journey is pinned. */
const HEADER_HEIGHT = 64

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

/**
 * Strobi's own page: a greeting, then the same journey as the home page, then what it costs and
 * what it is not.
 */
export default function StrobiPage() {
  const language = useCurrentLocale()
  const t = strobiMessages(language)
  const pageRef = useRef<HTMLDivElement>(null)
  const heroStrobiRef = useRef<HTMLDivElement>(null)
  const askRef = useRef<HTMLAnchorElement>(null)
  const [heroLook, setHeroLook] = useState<[number, number] | null>(null)
  const [heroState, setHeroState] = useState('waking')

  // It wakes as the page opens, then waits.
  useEffect(() => {
    const timer = setTimeout(() => setHeroState('idle'), 1600)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    const journey = pageRef.current?.querySelector<HTMLElement>('.strobi-journey')
    if (!journey) return
    const media = gsap.matchMedia()
    media.add(STROBI_JOURNEY_MEDIA, () => pinStrobiJourney(journey, { top: HEADER_HEIGHT }))
    let active = true
    void document.fonts.ready.then(() => {
      if (active) ScrollTrigger.refresh()
    })
    return () => {
      active = false
      media.revert()
    }
  }, [])

  const pointAtAsk = (on: boolean) => {
    setHeroLook(on ? lookTowards(heroStrobiRef.current, askRef.current) : null)
    setHeroState(on ? 'excited' : 'idle')
  }

  return (
    <ResourceShell
      alternatePath={STROBI_PATHS[language === 'fr' ? 'en' : 'fr']}
      appUrl={STROBI_WEB_APP_URL}
      wide
    >
      <div className="strobi-page" ref={pageRef}>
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
            <div className="strobi-journey__halo" aria-hidden="true" />
            <StrobiCharacter
              size="min(340px, 72vw)"
              state={heroState}
              lookAt={heroLook}
              followPointer
              interactive
              label={t.pet}
            />
          </div>
        </section>

        <StrobiJourney language={language} ctaClassName="strobi-button" />

        <section className="strobi-section strobi-plans">
          <h2>{t.plans.title}</h2>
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
      </div>
    </ResourceShell>
  )
}
