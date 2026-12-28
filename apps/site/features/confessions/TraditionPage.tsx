import SiteLink from '@/components/SiteLink'
import type { TraditionPageData, TraditionRow } from './confessions.functions'
import { confessionsBreadcrumbs } from './confessionsHead'
import { DatedList, Paragraphs, Section } from './ConfessionsParts'
import { buildWebAppConfessionsUrl } from './confessionsRoutes'
import ConfessionsShell from './ConfessionsShell'
import { CONFESSIONS_MESSAGES, fillConfessions } from './messages'

/** `/traditions/:language/:slug` — a tradition told as it tells itself, then what it holds. */
export default function TraditionPage({ page }: { page: TraditionPageData }) {
  const { language, name, about } = page
  const messages = CONFESSIONS_MESSAGES[language]
  const facts = [
    { label: messages.origin, value: page.origin.year, note: page.origin.event },
    { label: messages.members, value: page.members.value, note: page.members.source },
    { label: messages.reference, value: page.reference },
  ]
  return (
    <ConfessionsShell
      language={language}
      languagePaths={page.languagePaths}
      path={page.path}
      name={name}
      appUrl={buildWebAppConfessionsUrl({ kind: 'tradition', id: page.id })}
      breadcrumbs={confessionsBreadcrumbs(language, name)}
    >
      <article>
        <header>
          <h1 className="confessions-title font-serif text-4xl leading-tight md:text-5xl">{name}</h1>
          <p className="resource-prose mt-4">{page.description}</p>
          <dl className="confessions-facts">
            {facts.map(({ label, value, note }) => (
              <div key={label} className="resource-card">
                <dt>{label}</dt>
                <dd>
                  <strong>{value}</strong>
                  {note && <span className="resource-muted">{note}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </header>

        {about && (
          <>
            <div className="mt-10">
              <Paragraphs texts={about.portrait} />
            </div>
            <Section title={messages.aboutCenter}>
              <Paragraphs texts={about.center} />
            </Section>
            <Section title={messages.aboutMilestones}>
              <DatedList items={about.milestones} />
            </Section>
            <Section title={messages.aboutLife}>
              <Paragraphs texts={about.life} />
            </Section>
            <Section title={messages.aboutToday}>
              <Paragraphs texts={about.today} />
            </Section>
            <Section title={messages.aboutTexts}>
              <ul className="confessions-list">
                {about.texts.map(({ title, note, url }) => (
                  <li key={url}>
                    <a href={url} rel="noopener">
                      <span>{title}</span>
                      <span className="resource-muted">{note}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <p className="confessions-source">
                {fillConfessions(messages.aboutSources, { sources: about.sources })}
              </p>
            </Section>
          </>
        )}

        <Section title={messages.distinct}>
          {page.own.length ? (
            <PositionList rows={page.own} />
          ) : (
            <p className="resource-prose">{messages.noneDistinct}</p>
          )}
        </Section>

        <Section title={messages.shared}>
          {page.shared.length ? (
            <PositionList
              rows={page.shared}
              note={({ others }) =>
                fillConfessions(messages.withOthers[others === 1 ? 0 : 1], { count: others })
              }
            />
          ) : (
            <p className="resource-prose">{messages.noneShared}</p>
          )}
        </Section>

        <Section title={messages.closest}>
          <ul className="confessions-list">
            {page.closest.map(({ name: other, path, same, compared }) => (
              <li key={path}>
                <SiteLink href={path} rel="nofollow">
                  <span>{other}</span>
                  <span className="resource-muted">
                    {fillConfessions(messages.compareScore, { same, compared })}{' '}
                    {messages.compareScoreDetail}
                  </span>
                </SiteLink>
              </li>
            ))}
          </ul>
          <SiteLink className="resource-link mt-5 inline-block" href={page.comparePath} rel="nofollow">
            {messages.compareWith}
          </SiteLink>
        </Section>
      </article>
    </ConfessionsShell>
  )
}

const PositionList = ({
  rows,
  note,
}: {
  rows: readonly TraditionRow[]
  note?: (row: TraditionRow) => string
}) => (
  <ul className="confessions-list">
    {rows.map(row => (
      <li key={row.path}>
        <SiteLink href={row.path}>
          <span className="resource-muted">{row.doctrine}</span>
          <span>{row.position}</span>
          {note && <span className="resource-muted">{note(row)}</span>}
        </SiteLink>
      </li>
    ))}
  </ul>
)
