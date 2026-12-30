import SiteLink from '@/components/SiteLink'
import type { ConfessionsHomePageData } from './confessions.functions'
import CompareForm from './CompareForm'
import { DoctrineList } from './ConfessionsParts'
import { buildConfessionsPath, buildWebAppConfessionsUrl } from './confessionsRoutes'
import ConfessionsShell from './ConfessionsShell'
import { CONFESSIONS_MESSAGES, fillConfessions } from './messages'

/** `/traditions/:language` — the doctrines, the traditions and why they are set side by side. */
export default function ConfessionsHomePage({ page }: { page: ConfessionsHomePageData }) {
  const { language } = page
  const messages = CONFESSIONS_MESSAGES[language]
  const count = (value: number) => value.toLocaleString(language)
  return (
    <ConfessionsShell
      language={language}
      languagePaths={page.languagePaths}
      path={buildConfessionsPath(language)}
      name={messages.title}
      appUrl={buildWebAppConfessionsUrl()}
    >
      <header className="confessions-hero">
        <div>
          <h1 className="font-serif">{messages.title}</h1>
          <p>{messages.lead}</p>
        </div>
        <img src="/images/confessions/table.webp" alt="" width={720} height={720} />
      </header>

      <section className="confessions-section">
        <h2>{messages.traditions}</h2>
        <ul className="confessions-traditions">
          {page.traditions.map(({ name, path, origin }) => (
            <li key={path}>
              <SiteLink className="resource-card resource-card--link" href={path}>
                <span>{name}</span>
                <span className="resource-muted">{origin}</span>
              </SiteLink>
            </li>
          ))}
        </ul>
      </section>

      <section className="confessions-section">
        <h2>{messages.compareTitle}</h2>
        <CompareForm language={language} traditions={page.traditions} />
      </section>

      <section className="confessions-section">
        <h2>{messages.doctrines}</h2>
        {page.groups.map(({ title, doctrines }) => (
          <div key={title} className="confessions-group">
            <h3>{title}</h3>
            <DoctrineList doctrines={doctrines} />
          </div>
        ))}
      </section>

      <section className="confessions-section">
        <h2>{messages.whyTitle}</h2>
        <div className="resource-prose confessions-prose">
          {messages.whyText.split('\n\n').map(paragraph => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section className="confessions-section">
        <h2>{messages.sharesTitle}</h2>
        <p className="resource-prose">
          {fillConfessions(messages.sharesText, { total: count(page.total) })}
        </p>
        <ul className="confessions-populations">
          {page.populations.map(({ label, millions, source }) => (
            <li key={label}>
              <span>
                {label}
                <small className="resource-muted">{source}</small>
              </span>
              <strong>{fillConfessions(messages.sharesMillions, { count: count(millions) })}</strong>
            </li>
          ))}
        </ul>
      </section>
    </ConfessionsShell>
  )
}
