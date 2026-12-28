import SiteLink from '@/components/SiteLink'
import type { ReactNode } from 'react'
import type { DoctrineLink } from './confessions.functions'
import type { ReferenceLink } from './confessionsReferences'

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="confessions-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export const Paragraphs = ({ texts }: { texts: readonly string[] }) => (
  <div className="resource-prose confessions-prose">
    {texts.map(text => (
      <p key={text}>{text}</p>
    ))}
  </div>
)

export const DoctrineList = ({ doctrines }: { doctrines: readonly DoctrineLink[] }) => (
  <ul className="confessions-list">
    {doctrines.map(({ path, title, question }) => (
      <li key={path}>
        <SiteLink href={path}>
          <span>{title}</span>
          <span className="resource-muted">{question}</span>
        </SiteLink>
      </li>
    ))}
  </ul>
)

export const DatedList = ({ items }: { items: readonly { date: string; text: string }[] }) => (
  <dl className="confessions-dates">
    {items.map(({ date, text }) => (
      <div key={`${date}-${text}`}>
        <dt>{date}</dt>
        <dd>{text}</dd>
      </div>
    ))}
  </dl>
)

export const Reference = ({ label, path }: ReferenceLink) =>
  path ? (
    <SiteLink className="resource-link" href={path}>
      {label}
    </SiteLink>
  ) : (
    <span>{label}</span>
  )
