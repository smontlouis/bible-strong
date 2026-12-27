import type { KidsSeriesPageData } from './kids.functions'
import { KidsPeople, KidsSeriesTile, KidsStoryGrid } from './KidsParts'
import { buildWebAppKidsUrl, kidsBreadcrumbs } from './kidsRoutes'
import KidsShell from './KidsShell'
import { countKidsStories, fillKids, KIDS_MESSAGES } from './messages'

/** `/kids/:language/series/:slug` — the stories of a series, in order. */
export default function KidsSeriesPage({ page }: { page: KidsSeriesPageData }) {
  const { language, previous, next } = page
  const messages = KIDS_MESSAGES[language]
  return (
    <KidsShell
      language={language}
      languagePaths={page.languagePaths}
      appUrl={buildWebAppKidsUrl()}
      breadcrumbs={kidsBreadcrumbs(language, { label: page.title })}
    >
      <header className="kids-head">
        <p className="kids-eyebrow">{page.period}</p>
        <h1>{page.title}</h1>
        <p className="kids-lead">
          {countKidsStories(language, page.stories.length)} ·{' '}
          {fillKids(messages.minutes, { minutes: page.minutes })}
        </p>
      </header>
      <KidsStoryGrid stories={page.stories} language={language} eagerCount={4} />
      {page.people.length > 0 && (
        <section>
          <h2>{messages.seriesPeople}</h2>
          <KidsPeople people={page.people} language={language} />
        </section>
      )}
      <nav className="kids-around" aria-label={messages.allStories}>
        {previous && <KidsSeriesTile series={previous} language={language} />}
        {next && <KidsSeriesTile series={next} language={language} />}
      </nav>
    </KidsShell>
  )
}
