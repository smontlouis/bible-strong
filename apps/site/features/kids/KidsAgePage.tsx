import SiteLink from '@/components/SiteLink'
import type { KidsAgePageData } from './kids.functions'
import { KidsStoryGrid } from './KidsParts'
import { buildWebAppKidsUrl, kidsBreadcrumbs } from './kidsRoutes'
import KidsShell from './KidsShell'
import { fillKids, KIDS_MESSAGES } from './messages'

/** `/kids/:language/ages/:age` — the stories told from an age, series by series. */
export default function KidsAgePage({ page }: { page: KidsAgePageData }) {
  const { language, age } = page
  const messages = KIDS_MESSAGES[language]
  const title = fillKids(messages.ageTitle, { age })
  return (
    <KidsShell
      language={language}
      languagePaths={page.languagePaths}
      appUrl={buildWebAppKidsUrl()}
      breadcrumbs={kidsBreadcrumbs(language, { label: title })}
    >
      <header className="kids-head">
        <h1>{title}</h1>
        <p className="kids-lead">{fillKids(messages.ageLead, { count: page.storyCount, age })}</p>
        <nav className="kids-other-ages" aria-label={messages.otherAges}>
          {page.otherAges.map(other => (
            <SiteLink
              key={other.age}
              className={`kids-age kids-age--${other.age}`}
              href={other.path}
            >
              {fillKids(messages.fromAge, { age: other.age })}
            </SiteLink>
          ))}
        </nav>
      </header>
      {page.series.map((series, at) => (
        <section key={series.path} className="kids-age-series">
          <h2>
            <SiteLink href={series.path}>{series.title}</SiteLink>
          </h2>
          <KidsStoryGrid
            stories={series.stories}
            language={language}
            eagerCount={at === 0 ? 4 : 0}
          />
        </section>
      ))}
    </KidsShell>
  )
}
