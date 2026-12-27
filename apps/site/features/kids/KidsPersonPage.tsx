import SiteLink from '@/components/SiteLink'
import type { KidsPersonPageData } from './kids.functions'
import { KidsStoryGrid } from './KidsParts'
import { buildWebAppKidsUrl, kidsBreadcrumbs } from './kidsRoutes'
import KidsShell from './KidsShell'
import { fillKids, KIDS_MESSAGES } from './messages'

/** `/kids/:language/people/:slug` — who someone is, in a child's words, and their stories. */
export default function KidsPersonPage({ page }: { page: KidsPersonPageData }) {
  const { language, name } = page
  const messages = KIDS_MESSAGES[language]
  return (
    <KidsShell
      language={language}
      languagePaths={page.languagePaths}
      appUrl={buildWebAppKidsUrl()}
      breadcrumbs={kidsBreadcrumbs(language, { label: name })}
    >
      <article className="kids-portrait">
        <img
          src={page.picture}
          alt={fillKids(messages.portraitAlt, { name })}
          width={384}
          height={384}
          fetchPriority="high"
        />
        <div>
          <h1>{name}</h1>
          <p className="kids-lead">{page.subtitle}</p>
          {page.paragraphs.map(paragraph => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {page.curiosity && (
            <p className="kids-curiosity">
              <strong>{messages.curiosity}</strong> {page.curiosity}
            </p>
          )}
          {page.atlasPath && (
            <p>
              <SiteLink className="resource-link" href={page.atlasPath}>
                {messages.atlas}
              </SiteLink>
            </p>
          )}
        </div>
      </article>
      {page.stories.length > 0 && (
        <section>
          <h2>{messages.personStories}</h2>
          <KidsStoryGrid stories={page.stories} language={language} />
        </section>
      )}
    </KidsShell>
  )
}
