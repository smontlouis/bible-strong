import SiteLink from '@/components/SiteLink'
import { useState } from 'react'
import type { KidsPersonCard, KidsStoryPageData } from './kids.functions'
import { KidsAge, KidsPeople, KidsStoryTile } from './KidsParts'
import { kidsBreadcrumbs } from './kidsRoutes'
import KidsShell from './KidsShell'
import type { KidsPagePart } from './kidsText'
import { fillKids, KIDS_MESSAGES } from './messages'

/** The words of a painted page, each person linked to their own at their first mention. */
function PageWords({
  parts,
  people,
}: {
  parts: readonly KidsPagePart[]
  people: ReadonlyMap<string, KidsPersonCard>
}) {
  return (
    <p>
      {parts.map((part, at) => {
        const person = part.person ? people.get(part.person) : undefined
        const words = person ? <SiteLink href={person.path}>{part.text}</SiteLink> : part.text
        return part.hard ? (
          <span key={at} className="kids-hard">
            {words}
          </span>
        ) : (
          <span key={at}>{words}</span>
        )
      })}
    </p>
  )
}

/** `/kids/:language/:slug` — a story, whole: its painted pages, a question, who is in it. */
export default function KidsStoryPage({ page }: { page: KidsStoryPageData }) {
  const { language, title, series, previous, next } = page
  const messages = KIDS_MESSAGES[language]
  const [hidesHard, setHidesHard] = useState(false)
  const people = new Map(page.people.map(person => [person.key, person]))
  const hasHard = page.pages.some(({ parts }) => parts.some(({ hard }) => hard))

  return (
    <KidsShell
      language={language}
      languagePaths={page.languagePaths}
      appUrl={page.appUrl}
      breadcrumbs={kidsBreadcrumbs(
        language,
        { label: series.title, path: series.path },
        { label: title }
      )}
    >
      <article className={hidesHard ? 'kids-tale kids-tale--gentle' : 'kids-tale'}>
        <header className="kids-head">
          <p className="kids-eyebrow">
            <SiteLink href={series.path}>{series.title}</SiteLink> ·{' '}
            {fillKids(messages.storyPosition, { n: series.position, total: series.storyCount })}
          </p>
          <h1>{title}</h1>
          <p className="kids-facts">
            <KidsAge language={language} age={page.age} />
            <span>{fillKids(messages.minutes, { minutes: page.minutes })}</span>
            {page.referencePath ? (
              <SiteLink href={page.referencePath}>{page.reference}</SiteLink>
            ) : (
              <span>{page.reference}</span>
            )}
            <a href={page.appUrl}>{messages.readInApp}</a>
          </p>
        </header>

        {page.warning && (
          <aside className="kids-warning">
            <h2>{messages.warning}</h2>
            <p>{page.warning}</p>
            {hasHard && (
              <label>
                <input
                  type="checkbox"
                  checked={hidesHard}
                  onChange={event => setHidesHard(event.target.checked)}
                />
                {messages.hideHard}
              </label>
            )}
          </aside>
        )}

        <div className="kids-pages">
          {page.pages.map(({ picture, parts }, at) => (
            <div key={picture} className="kids-spread">
              <img
                src={picture}
                alt={fillKids(messages.pictureAlt, {
                  title,
                  n: at + 1,
                  total: page.pages.length,
                })}
                width={900}
                height={900}
                loading={at === 0 ? 'eager' : 'lazy'}
                // The first painting is what the reader sees first.
                fetchPriority={at === 0 ? 'high' : undefined}
                decoding="async"
              />
              <PageWords parts={parts} people={people} />
            </div>
          ))}
        </div>

        <section className="kids-talk">
          <h2>{messages.talk}</h2>
          <p>{page.question}</p>
        </section>
      </article>

      {page.people.length > 0 && (
        <section>
          <h2>{messages.storyPeople}</h2>
          <KidsPeople people={page.people} language={language} />
        </section>
      )}

      <nav className="kids-around" aria-label={messages.seeSeries}>
        {previous && (
          <div>
            <p>{messages.previous}</p>
            <KidsStoryTile story={previous} language={language} />
          </div>
        )}
        {next && (
          <div>
            <p>{messages.next}</p>
            <KidsStoryTile story={next} language={language} />
          </div>
        )}
        <p className="kids-around__all">
          <SiteLink className="resource-link" href={series.path}>
            {messages.seeSeries} : {series.title}
          </SiteLink>
        </p>
      </nav>
    </KidsShell>
  )
}
