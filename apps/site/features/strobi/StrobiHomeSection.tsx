import { useRef, useState } from 'react'
import SiteLink from '@/components/SiteLink'
import { TextReveal } from '@/components/ui/text-reveal'
import type { ResourceLanguage } from '../resources/publicSite'
import StrobiCharacter from './StrobiCharacter'
import { STROBI_PATHS, strobiMessages } from './strobiMessages'

/**
 * Strobi's section of the home page, after the journey through Abel's name: the question the
 * journey leaves open, a Strobi that follows the pointer and reacts when touched, and the way
 * to its page. Its height does not depend on the avatar, which is drawn after the first paint,
 * so the pinned sections around it keep their places.
 */
export default function StrobiHomeSection({ language }: { language: ResourceLanguage }) {
  const t = strobiMessages(language)
  const stageRef = useRef<HTMLDivElement>(null)
  const [eager, setEager] = useState(false)
  return (
    <section className="strobi-home" id="strobi">
      <div className="strobi-home__stage landing-reveal" ref={stageRef}>
        <p className="strobi-home__question">{t.demo.question}</p>
        <StrobiCharacter
          size="min(260px, 62vw)"
          state={eager ? 'excited' : 'idle'}
          followPointer
          interactive
          label={t.pet}
        />
      </div>
      <div className="strobi-home__copy landing-reveal">
        <p className="strobi-eyebrow">{t.home.eyebrow}</p>
        <h2>
          <TextReveal>{t.home.title}</TextReveal>
        </h2>
        <p>{t.home.body}</p>
        <SiteLink
          className="strobi-home__meet"
          href={STROBI_PATHS[language]}
          onPointerEnter={() => setEager(true)}
          onPointerLeave={() => setEager(false)}
        >
          {t.home.meet} <span aria-hidden="true">→</span>
        </SiteLink>
      </div>
    </section>
  )
}
