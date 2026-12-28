import SiteLink from '@/components/SiteLink'
import type { DoctrinePageData } from './confessions.functions'
import { confessionsBreadcrumbs } from './confessionsHead'
import { DatedList, DoctrineList, Paragraphs, Reference, Section } from './ConfessionsParts'
import { buildWebAppConfessionsUrl } from './confessionsRoutes'
import ConfessionsShell from './ConfessionsShell'
import { CONFESSIONS_MESSAGES, fillConfessions } from './messages'

/** `/traditions/:language/doctrines/:slug` — a question, and how each tradition answers it. */
export default function DoctrinePage({ page }: { page: DoctrinePageData }) {
  const { language, title, voices, readings } = page
  const messages = CONFESSIONS_MESSAGES[language]
  const source = (text: string) => (
    <p className="confessions-source">{fillConfessions(messages.source, { source: text })}</p>
  )
  return (
    <ConfessionsShell
      language={language}
      languagePaths={page.languagePaths}
      path={page.path}
      name={title}
      appUrl={buildWebAppConfessionsUrl({ kind: 'doctrine', id: page.id })}
      breadcrumbs={confessionsBreadcrumbs(language, page.name)}
    >
      <article>
        <header>
          <h1 className="confessions-title font-serif text-4xl leading-tight md:text-5xl">{title}</h1>
          <p className="mt-4 text-xl font-medium leading-snug">{page.question}</p>
          <p className="resource-prose mt-5">{page.intro}</p>
        </header>

        <section className="confessions-common">
          <h2>{messages.common}</h2>
          <p className="resource-prose">{page.common}</p>
        </section>

        <Section title={messages.positions}>
          <ul className="confessions-positions">
            {page.positions.map(({ label, share, traditions, source: text, explanation }) => (
              <li key={label} className="resource-card">
                <h3>{label}</h3>
                {share && (
                  <div className="confessions-share">
                    <span className="confessions-share__bar" aria-hidden="true">
                      <span style={{ width: `${Math.max(share.value, 0.6)}%` }} />
                    </span>
                    <span>{fillConfessions(messages.ofChristians, { share: share.text })}</span>
                  </div>
                )}
                {traditions.length ? (
                  <ul className="confessions-chips">
                    {traditions.map(({ name, path }) => (
                      <li key={path}>
                        <SiteLink className="resource-chip" href={path}>
                          {name}
                        </SiteLink>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="resource-muted mt-2 text-sm">{messages.schoolOfThought}</p>
                )}
                {explanation && <p className="resource-prose mt-4">{explanation}</p>}
                {text && source(text)}
              </li>
            ))}
          </ul>
        </Section>

        {voices && (
          <Section title={voices.title}>
            <p className="resource-prose">{voices.intro}</p>
            <ul className="confessions-voices">
              {voices.items.map(({ tradition, cells, source: text }, at) => (
                <li key={`${tradition.path}-${at}`}>
                  <h3>
                    <SiteLink className="resource-link" href={tradition.path}>
                      {tradition.name}
                    </SiteLink>
                  </h3>
                  <dl>
                    {cells.map(cell => (
                      <div key={cell.label}>
                        <dt>{cell.label}</dt>
                        <dd>{cell.text}</dd>
                      </div>
                    ))}
                  </dl>
                  {text && source(text)}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title={messages.passagesTitle}>
          <ul className="confessions-passages">
            {page.passages.map(({ references, readings: texts }) => (
              <li key={references[0]?.label} className="resource-card">
                <h3>
                  {references.map((reference, at) => (
                    <span key={reference.label}>
                      {at > 0 && ' ; '}
                      <Reference {...reference} />
                    </span>
                  ))}
                </h3>
                <dl>
                  {texts.map((text, at) => (
                    <div key={readings[at]}>
                      <dt>{readings[at]}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          {page.otherVerses.length > 0 && (
            <p className="confessions-verses">
              <span className="resource-muted">{messages.otherVerses} </span>
              {page.otherVerses.map((reference, at) => (
                <span key={reference.label}>
                  {at > 0 && ' ; '}
                  <Reference {...reference} />
                </span>
              ))}
            </p>
          )}
        </Section>

        <Section title={messages.heartTitle}>
          <Paragraphs texts={page.heart} />
        </Section>

        <Section title={messages.history}>
          <DatedList items={page.history} />
        </Section>

        {page.sameGroup.length > 0 && (
          <Section title={messages.sameGroup}>
            <DoctrineList doctrines={page.sameGroup} />
          </Section>
        )}
      </article>
    </ConfessionsShell>
  )
}
