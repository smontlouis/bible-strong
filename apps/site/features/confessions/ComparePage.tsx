import SiteLink from '@/components/SiteLink'
import CompareForm from './CompareForm'
import type { ComparePageData } from './confessions.functions'
import { confessionsBreadcrumbs } from './confessionsHead'
import { Section } from './ConfessionsParts'
import { buildComparePath, buildWebAppConfessionsUrl } from './confessionsRoutes'
import ConfessionsShell from './ConfessionsShell'
import { CONFESSIONS_MESSAGES, fillConfessions } from './messages'

/** `/traditions/:language/compare?a=…&b=…` — two traditions, doctrine by doctrine. */
export default function ComparePage({ page }: { page: ComparePageData }) {
  const { language, comparison, selected, table } = page
  const messages = CONFESSIONS_MESSAGES[language]
  return (
    <ConfessionsShell
      language={language}
      languagePaths={page.languagePaths}
      path={buildComparePath(language, selected)}
      name={
        comparison ? `${comparison.a.name} – ${comparison.b.name}` : messages.compareTitle
      }
      appUrl={buildWebAppConfessionsUrl()}
      breadcrumbs={confessionsBreadcrumbs(language, messages.compareTitle)}
    >
      <h1 className="confessions-title font-serif text-4xl leading-tight md:text-5xl">{messages.compareTitle}</h1>
      <p className="resource-prose mt-4">{messages.compareLead}</p>
      <div className="mt-8">
        <CompareForm language={language} traditions={page.traditions} selected={selected} />
      </div>

      {comparison && (
        <>
          <p className="confessions-score">
            <strong>
              {fillConfessions(messages.compareScore, {
                same: comparison.same.length,
                compared: comparison.same.length + comparison.different.length,
              })}
            </strong>{' '}
            {messages.compareScoreDetail}
          </p>
          <Section title={fillConfessions(messages.compareSame, { count: comparison.same.length })}>
            <ul className="confessions-list">
              {comparison.same.map(({ doctrine, path, position }) => (
                <li key={path}>
                  <SiteLink href={path}>
                    <span className="resource-muted">{doctrine}</span>
                    <span>{position}</span>
                  </SiteLink>
                </li>
              ))}
            </ul>
          </Section>
          <Section 
            title={fillConfessions(messages.compareDifferent, {
              count: comparison.different.length,
            })}
          >
            <ul className="confessions-passages">
              {comparison.different.map(({ doctrine, path, a, b }) => (
                <li key={path} className="resource-card">
                  <h3>
                    <SiteLink className="resource-link" href={path}>
                      {doctrine}
                    </SiteLink>
                  </h3>
                  <dl>
                    <div>
                      <dt>{comparison.a.name}</dt>
                      <dd>{a}</dd>
                    </div>
                    <div>
                      <dt>{comparison.b.name}</dt>
                      <dd>{b}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}

      {table.length > 0 && (
        <Section title={messages.compareTable}>
          <p className="resource-prose">{messages.compareTableLead}</p>
          <div className="confessions-table" tabIndex={0} role="region" aria-label={messages.compareTable}>
            <table>
              <thead>
                <tr>
                  <td />
                  {table.map(({ name }) => (
                    <th key={name} scope="col">
                      <span>{name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.map(({ name, cells }) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    {cells.map((cell, at) => (
                      <td key={table[at]!.name}>
                        {cell && (
                          <SiteLink
                            href={cell.path}
                            rel="nofollow"
                            aria-label={`${name} – ${table[at]!.name} : ${fillConfessions(
                              messages.compareScore,
                              cell
                            )}`}
                          >
                            {cell.same}
                            <small>/{cell.compared}</small>
                          </SiteLink>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </ConfessionsShell>
  )
}
