import SiteLink from '@/components/SiteLink'
import type { ReactNode } from 'react'
import ResourceShell from '../resources/ResourceShell'
import {
  timelineDateParts,
  type BibleIntroductionChapter,
  type BibleIntroductionPageData,
} from './bibleIntroduction'
import { bibleIntroductionBreadcrumbs } from './bibleIntroductionHead'
import { BIBLE_INTRODUCTION_MESSAGES } from './bibleIntroductionMessages'
import { buildBibleIntroductionPath, buildWebAppBibleIntroductionUrl } from './bibleRoutes'
import { defaultBibleVersionId } from './bibleVersions'

/** The figure of a place without a portrait (ADR-0089), the app's own. */
const PLACE_PLACEHOLDER = '/images/entity-avatars/place-1.webp'

// Outline icons of the four questions, drawn like Lucide's (pen, people, clock, target).
const ICONS = {
  who: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z',
  forWhom:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  when: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M12 6v6l4 2',
  why: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4',
} as const

const EYEBROW = 'resource-muted block text-sm font-medium uppercase tracking-[0.14em]'

const Section = ({ id, title, children }: { id?: string; title: string; children: ReactNode }) => (
  <section id={id} className="mt-12">
    <h2 className="mb-4 text-xl font-semibold">{title}</h2>
    {children}
  </section>
)

/** Several understandings, each by its claim, then what it rests on. */
const Views = ({ views }: { views: readonly { claim: string; detail: string }[] }) => (
  <ul className="bible-intro__views">
    {views.map(view => (
      <li key={view.claim}>
        {/* The claim reads as the title of its understanding; what it rests on is text. */}
        <p className="font-semibold">{view.claim}</p>
        <p className="resource-prose text-[0.98rem]">{view.detail}</p>
      </li>
    ))}
  </ul>
)

const SubLabel = ({ children }: { children: ReactNode }) => (
  <p className="bible-intro__sublabel">{children}</p>
)

const Paragraph = ({ children }: { children: ReactNode }) => (
  <p className="resource-prose">{children}</p>
)

/** One of the four questions, folded on its short answer. */
const Question = ({
  icon,
  question,
  short,
  children,
}: {
  icon: keyof typeof ICONS
  question: string
  short: string
  children: ReactNode
}) => (
  <details className="resource-details bible-intro__question">
    <summary>
      <span className="bible-intro__icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width={19}
          height={19}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path d={ICONS[icon]} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="resource-muted block text-sm">{question}</span>
        <span className="block font-serif text-[1.06rem] leading-snug">{short}</span>
      </span>
    </summary>
    <div className="bible-intro__answer">{children}</div>
  </details>
)

/** The year of an event in large, its era in small under it. */
const TimelineDates = ({ dates, language }: { dates: string; language: 'fr' | 'en' }) => {
  const { main, era } = timelineDateParts(dates, language)
  return (
    <span className="bible-intro__dates">
      <b
        className={
          main.includes('–') ? 'bible-intro__year bible-intro__year--span' : 'bible-intro__year'
        }
      >
        {main}
      </b>
      {era && <small className="bible-intro__era">{era}</small>}
    </span>
  )
}

const ChapterChip = ({ chapter }: { chapter: BibleIntroductionChapter }) =>
  chapter.path ? (
    <SiteLink className="resource-chip" href={chapter.path}>
      {chapter.label}
    </SiteLink>
  ) : (
    <span className="resource-chip">{chapter.label}</span>
  )

/** `/bible/:version/:book/introduction` — what a book is, before its first chapter (ADR-0121). */
export default function BibleIntroductionPage({ page }: { page: BibleIntroductionPageData }) {
  const { versionId, language, book } = page
  const messages = BIBLE_INTRODUCTION_MESSAGES[language]
  const otherLanguage = language === 'fr' ? 'en' : 'fr'

  return (
    <ResourceShell
      // The same introduction in the other language, in the reference Bible of that language.
      alternatePath={buildBibleIntroductionPath({
        versionId: defaultBibleVersionId(otherLanguage),
        book,
      })}
      appUrl={buildWebAppBibleIntroductionUrl({ versionId, book })}
      section="bible"
      breadcrumbs={bibleIntroductionBreadcrumbs(page)}
    >
      <article className="bible-intro" data-part={page.part}>
        <header className="bible-intro__opening">
          {page.hero ? (
            <figure className="bible-intro__hero">
              <img
                src={page.hero.picture.src}
                {...(page.hero.picture.srcSet
                  ? {
                      srcSet: page.hero.picture.srcSet,
                      sizes: '(max-width: 760px) 100vw, 760px',
                    }
                  : {})}
                alt={page.hero.caption}
                width={1254}
                height={784}
                decoding="async"
              />
              <figcaption>{page.hero.caption}</figcaption>
            </figure>
          ) : (
            <div className="bible-intro__band" aria-hidden="true" />
          )}
          <div className="bible-intro__titles">
            <p className={EYEBROW}>{messages.kicker}</p>
            <h1 className="mt-2 font-serif text-4xl font-normal leading-tight md:text-5xl">
              {page.bookName}
            </h1>
            {page.originalTitle && (
              <p
                className="bible-intro__original font-serif"
                lang={page.originalTitle.lang}
                dir={page.originalTitle.dir}
              >
                {page.originalTitle.title}
              </p>
            )}
            <ul className="mt-4 flex flex-wrap gap-2">
              <li>
                <SiteLink className="resource-chip" href={page.start.path}>
                  {page.chaptersLabel}
                </SiteLink>
              </li>
              {page.genre && (
                <li>
                  <a className="bible-intro__part-chip" href="#genre">
                    {page.genre.name}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </header>

        <p className="resource-prose bible-intro__lead mt-8">{page.lead}</p>

        <div className="resource-card bible-intro__essentials mt-8">
          <Question icon="who" question={messages.who} short={page.who.short}>
            {page.who.note && <Paragraph>{page.who.note}</Paragraph>}
            {page.who.views ? (
              <>
                <SubLabel>{messages.understandings}</SubLabel>
                <Views views={page.who.views} />
              </>
            ) : (
              page.who.text && <Paragraph>{page.who.text}</Paragraph>
            )}
          </Question>
          <Question icon="forWhom" question={messages.forWhom} short={page.forWhom.short}>
            <Paragraph>{page.forWhom.text}</Paragraph>
          </Question>
          <Question icon="when" question={messages.when} short={page.when.short}>
            {page.when.writing && (
              <div className="bible-intro__writing">
                {page.when.writing.picture && (
                  <img
                    src={page.when.writing.picture}
                    alt=""
                    width={768}
                    height={432}
                    loading="lazy"
                  />
                )}
                {page.when.writing.path ? (
                  <SiteLink className="resource-link text-sm" href={page.when.writing.path}>
                    {page.when.writing.label}
                  </SiteLink>
                ) : (
                  <span className="resource-muted text-sm">{page.when.writing.label}</span>
                )}
              </div>
            )}
            {page.when.views.length > 1 ? (
              <>
                <SubLabel>{messages.understandings}</SubLabel>
                <Views views={page.when.views} />
              </>
            ) : (
              page.when.views[0] && (
                <Paragraph>
                  {page.when.views[0].claim}
                  {/[.!?…]$/u.test(page.when.views[0].claim) ? ' ' : '. '}
                  {page.when.views[0].detail}
                </Paragraph>
              )
            )}
            <SubLabel>{messages.storyTime}</SubLabel>
            <Paragraph>{page.when.story}</Paragraph>
            {page.events.length > 0 && (
              <a className="resource-link text-sm font-semibold" href="#timeline">
                {messages.timeline} ↓
              </a>
            )}
          </Question>
          <Question icon="why" question={messages.why} short={page.why.short}>
            <Paragraph>{page.why.text}</Paragraph>
            <SubLabel>{messages.setting}</SubLabel>
            <Paragraph>{page.why.setting}</Paragraph>
            {page.why.quote && (
              <>
                <SubLabel>{messages.ownWords}</SubLabel>
                <blockquote className="bible-intro__quote font-serif">
                  {language === 'fr' ? `« ${page.why.quote.text} »` : `“${page.why.quote.text}”`}
                </blockquote>
                {page.why.quote.path ? (
                  <SiteLink className="resource-link text-sm" href={page.why.quote.path}>
                    {page.why.quote.reference}
                  </SiteLink>
                ) : (
                  <span className="resource-muted text-sm">{page.why.quote.reference}</span>
                )}
              </>
            )}
          </Question>
        </div>

        {page.genre && (
          <details id="genre" className="resource-card resource-details bible-intro__genre mt-4">
            <summary>
              {/* One cell for the label and the name, so the sign stays on their row. */}
              <span className="min-w-0">
                <span className="resource-muted block text-sm">{messages.genre}</span>
                <span className="block font-serif text-[1.06rem] leading-snug">
                  {page.genre.name}
                </span>
              </span>
            </summary>
            <div className="bible-intro__answer">
              <Paragraph>{page.genre.lead}</Paragraph>
              <SubLabel>{messages.genreRead}</SubLabel>
              <ul className="bible-intro__read">
                {page.genre.read.map(advice => (
                  <li key={advice} className="resource-prose">
                    {advice}
                  </li>
                ))}
              </ul>
              {page.genre.views && (
                <>
                  <SubLabel>{messages.understandings}</SubLabel>
                  <Views views={page.genre.views} />
                </>
              )}
              <SubLabel>{page.genre.booksLabel}</SubLabel>
              <ul className="flex flex-wrap gap-2">
                {page.genre.books.map(other => (
                  <li key={other.name}>
                    {other.path ? (
                      <SiteLink className="resource-chip" href={other.path}>
                        {other.name}
                      </SiteLink>
                    ) : (
                      <span
                        className="resource-chip"
                        aria-current={other.current ? 'page' : undefined}
                      >
                        {other.name}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </details>
        )}

        {page.people.length > 0 && (
          <Section title={messages.people}>
            <ul className="bible-intro__people">
              {page.people.map(person => (
                <li key={person.path}>
                  <SiteLink href={person.path} className="bible-intro__person">
                    {person.picture ? (
                      <img src={person.picture} alt="" width={256} height={256} loading="lazy" />
                    ) : (
                      <span className="bible-intro__initial" aria-hidden="true">
                        {person.name.slice(0, 1)}
                      </span>
                    )}
                    <span className="text-sm font-semibold">{person.name}</span>
                  </SiteLink>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {page.places.length > 0 && (
          <Section title={messages.places}>
            <ul className="bible-intro__places">
              {page.places.map(place => (
                <li key={place.path}>
                  <SiteLink href={place.path} className="bible-intro__place">
                    {/* A place without a portrait shows the grey clay figure, as in the app. */}
                    <img
                      src={place.picture ?? PLACE_PLACEHOLDER}
                      alt=""
                      width={768}
                      height={768}
                      loading="lazy"
                    />
                    <span>{place.name}</span>
                  </SiteLink>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title={page.outlineTitle}>
          {page.outline.length > 1 && (
            <div className="bible-intro__bar" aria-hidden="true">
              {page.outline.map((stage, index) => (
                <i key={index} style={{ flexGrow: stage.weight }} />
              ))}
            </div>
          )}
          <ol className="resource-card bible-intro__outline">
            {page.outline.map(stage => {
              const content = (
                <>
                  <span className="bible-intro__range">{stage.range}</span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{stage.title}</span>
                    <span className="resource-prose block text-[0.98rem]">{stage.summary}</span>
                  </span>
                </>
              )
              return (
                <li key={`${stage.range}-${stage.title}`}>
                  {stage.path ? (
                    <SiteLink className="bible-intro__stage" href={stage.path}>
                      {content}
                    </SiteLink>
                  ) : (
                    <div className="bible-intro__stage">{content}</div>
                  )}
                </li>
              )
            })}
          </ol>
        </Section>

        {page.events.length > 0 && (
          <Section id="timeline" title={messages.timeline}>
            <p className="resource-muted -mt-2 mb-5 text-sm">{messages.timelineSubtitle}</p>
            <ol className="bible-intro__timeline">
              {page.events.map((event, index) => (
                <li
                  key={event.slug}
                  className={index === 0 ? 'bible-intro__event--first' : undefined}
                >
                  {event.gap && <p className="bible-intro__gap">{event.gap}</p>}
                  <div className="bible-intro__event">
                    <TimelineDates dates={event.dates} language={language} />
                    <div className="bible-intro__event-card">
                      <SiteLink className="bible-intro__event-link" href={event.path}>
                        {event.picture && (
                          <img
                            src={event.picture}
                            alt=""
                            width={index === 0 ? 768 : 256}
                            height={index === 0 ? 480 : 256}
                            loading="lazy"
                          />
                        )}
                        <span className="bible-intro__event-title font-semibold">
                          {event.title}
                        </span>
                      </SiteLink>
                      <ChapterChip chapter={event.chapter} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </Section>
        )}

        {page.themes.length > 0 && (
          <Section title={messages.themes}>
            <ul className="resource-card bible-intro__themes">
              {page.themes.map(theme => (
                <li key={theme.title}>
                  <h3 className="font-semibold">{theme.title}</h3>
                  <p className="resource-prose mt-1">{theme.text}</p>
                  {theme.chapters.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {theme.chapters.map(chapter => (
                        <li key={chapter.label}>
                          <ChapterChip chapter={chapter} />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {page.reflection && (
          <aside className="bible-intro__reflection mt-12">
            <p className={EYEBROW}>{messages.reflection}</p>
            <p className="mt-2 font-serif text-xl leading-relaxed">{page.reflection}</p>
          </aside>
        )}

        <SiteLink
          className="resource-card resource-card--link bible-intro__start mt-10"
          href={page.start.path}
        >
          {page.start.label} →
        </SiteLink>

        {(page.previous || page.next) && (
          <nav className="bible-intro__neighbours mt-10" aria-label={messages.neighbours}>
            {page.previous ? (
              <SiteLink className="resource-link" href={page.previous.path} rel="prev">
                <span className="resource-muted block text-xs">{messages.previousBook}</span>←{' '}
                {page.previous.name}
              </SiteLink>
            ) : (
              <span />
            )}
            {page.next && (
              <SiteLink className="resource-link text-right" href={page.next.path} rel="next">
                <span className="resource-muted block text-xs">{messages.nextBook}</span>
                {page.next.name} →
              </SiteLink>
            )}
          </nav>
        )}
      </article>
    </ResourceShell>
  )
}
