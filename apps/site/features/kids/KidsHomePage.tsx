import SiteLink from '@/components/SiteLink'
import type { KidsHomePageData } from './kids.functions'
import { KidsPeople, KidsSearch, KidsSeriesTile, KidsStoryGrid } from './KidsParts'
import { buildWebAppKidsUrl } from './kidsRoutes'
import KidsShell from './KidsShell'
import { countKidsStories, fillKids, KIDS_MESSAGES } from './messages'

/** `/kids/:language` — the stories parents ask for, the ages, then every series in order. */
export default function KidsHomePage({ page }: { page: KidsHomePageData }) {
  const { language } = page
  const messages = KIDS_MESSAGES[language]
  return (
    <KidsShell
      language={language}
      languagePaths={page.languagePaths}
      appUrl={buildWebAppKidsUrl()}
      hero={
        <section className="kids-hero">
          <div className="kids-hero__sky" aria-hidden="true">
            <span className="kids-dove" />
          </div>
          <div className="kids-hero__text">
            <h1>{messages.homeTitle}</h1>
            <p>{fillKids(messages.homeLead, { count: page.storyCount })}</p>
            <KidsSearch language={language} />
          </div>
        </section>
      }
    >
      <section>
        <h2>{messages.bestKnown}</h2>
        <KidsStoryGrid stories={page.bestKnown} language={language} />
      </section>

      <section>
        <h2>{messages.byAge}</h2>
        <p className="kids-lead">{messages.byAgeLead}</p>
        <ul className="kids-ages">
          {page.ages.map(({ age, path, storyCount }) => (
            <li key={age}>
              <SiteLink className={`kids-age-card kids-age--${age}`} href={path}>
                <span>{fillKids(messages.fromAge, { age })}</span>
                <span>{countKidsStories(language, storyCount)}</span>
              </SiteLink>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>{messages.allStories}</h2>
        <p className="kids-lead">{messages.allStoriesLead}</p>
        {page.periods.map(period => (
          <div key={period.title} className="kids-period">
            <h3>{period.title}</h3>
            <p>{period.subtitle}</p>
            <ul className="kids-series-grid">
              {period.series.map(series => (
                <li key={series.path}>
                  <KidsSeriesTile series={series} language={language} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section>
        <h2>{messages.people}</h2>
        <p className="kids-lead">{messages.peopleLead}</p>
        <KidsPeople people={page.people} language={language} />
      </section>

      <section>
        <h2>{messages.parents}</h2>
        <dl className="kids-questions">
          {messages.questions.map(([question, answer]) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    </KidsShell>
  )
}
