import SiteLink from '@/components/SiteLink'
import { useEffect, useRef, useState } from 'react'
import {
  searchKids,
  type KidsPersonCard,
  type KidsSearchResults,
  type KidsSeriesCard,
  type KidsStoryCard,
} from './kids.functions'
import type { KidsLanguage } from './kidsLanguages'
import { countKidsStories, fillKids, KIDS_MESSAGES } from './messages'

export function KidsAge({ language, age }: { language: KidsLanguage; age: number }) {
  return (
    <span className={`kids-age kids-age--${age}`}>
      {fillKids(KIDS_MESSAGES[language].fromAge, { age })}
    </span>
  )
}

/** A story as the lists show it: its cover, its title, where it is told and for whom. */
export function KidsStoryTile({
  story,
  language,
  eager = false,
}: {
  story: KidsStoryCard
  language: KidsLanguage
  eager?: boolean
}) {
  const messages = KIDS_MESSAGES[language]
  return (
    <SiteLink className="kids-story" href={story.path}>
      <span className="kids-story__cover">
        <img
          src={story.picture}
          alt={fillKids(messages.coverAlt, { title: story.title })}
          width={420}
          height={420}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
        />
        <KidsAge language={language} age={story.age} />
      </span>
      <span className="kids-story__title">{story.title}</span>
      <span className="kids-story__facts">
        {story.reference} · {fillKids(messages.minutes, { minutes: story.minutes })}
      </span>
    </SiteLink>
  )
}

export function KidsStoryGrid({
  stories,
  language,
  eagerCount = 0,
}: {
  stories: readonly KidsStoryCard[]
  language: KidsLanguage
  /** How many covers the first screen shows. */
  eagerCount?: number
}) {
  return (
    <ul className="kids-grid">
      {stories.map((story, at) => (
        <li key={story.id}>
          <KidsStoryTile story={story} language={language} eager={at < eagerCount} />
        </li>
      ))}
    </ul>
  )
}

export function KidsSeriesTile({
  series,
  language,
}: {
  series: KidsSeriesCard
  language: KidsLanguage
}) {
  return (
    <SiteLink className="kids-series" href={series.path}>
      <img src={series.picture} alt="" width={72} height={72} loading="lazy" decoding="async" />
      <span>
        <span className="kids-series__title">{series.title}</span>
        <span className="kids-series__count">{countKidsStories(language, series.storyCount)}</span>
      </span>
    </SiteLink>
  )
}

export function KidsPeople({
  people,
  language,
}: {
  people: readonly KidsPersonCard[]
  language: KidsLanguage
}) {
  return (
    <ul className="kids-people">
      {people.map(person => (
        <li key={person.key}>
          <SiteLink className="kids-person" href={person.path}>
            <img
              src={person.picture}
              alt={fillKids(KIDS_MESSAGES[language].portraitAlt, { name: person.name })}
              width={120}
              height={120}
              loading="lazy"
              decoding="async"
            />
            <span className="kids-person__name">{person.name}</span>
            <span className="kids-person__line">{person.subtitle}</span>
          </SiteLink>
        </li>
      ))}
    </ul>
  )
}

/**
 * The search of the section, among the titles, the references and the people. Without the
 * script it is a plain field; the series and the ages remain.
 */
export function KidsSearch({ language }: { language: KidsLanguage }) {
  const messages = KIDS_MESSAGES[language]
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<KidsSearchResults | undefined>()
  const latest = useRef('')

  useEffect(() => {
    const trimmed = query.trim()
    latest.current = trimmed
    if (trimmed.length < 2) {
      setResults(undefined)
      return
    }
    const timer = window.setTimeout(() => {
      searchKids({ data: { language, query: trimmed } })
        .then(found => {
          if (latest.current === trimmed) setResults(found)
        })
        .catch(() => {
          if (latest.current === trimmed) setResults({ stories: [], people: [] })
        })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [language, query])

  const found = results && results.stories.length + results.people.length > 0
  return (
    <div className="kids-search">
      <label className="sr-only" htmlFor="kids-search">
        {messages.search}
      </label>
      <svg aria-hidden="true" viewBox="0 0 20 20">
        <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="m13.2 13.2 3.6 3.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        id="kids-search"
        type="search"
        autoComplete="off"
        spellCheck={false}
        placeholder={messages.searchPlaceholder}
        value={query}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape') setQuery('')
        }}
      />
      {results && (
        <div className="kids-search__results" aria-live="polite">
          {found ? (
            <ul>
              {results.people.map(person => (
                <li key={person.key}>
                  <SiteLink className="kids-found" href={person.path}>
                    <img
                      className="kids-found__face"
                      src={person.picture}
                      alt=""
                      width={48}
                      height={48}
                    />
                    <span>
                      <span className="kids-found__title">{person.name}</span>
                      <span className="kids-found__line">{person.subtitle}</span>
                    </span>
                  </SiteLink>
                </li>
              ))}
              {results.stories.map(story => (
                <li key={story.id}>
                  <SiteLink className="kids-found" href={story.path}>
                    <img src={story.picture} alt="" width={48} height={48} />
                    <span>
                      <span className="kids-found__title">{story.title}</span>
                      <span className="kids-found__line">{story.reference}</span>
                    </span>
                    <KidsAge language={language} age={story.age} />
                  </SiteLink>
                </li>
              ))}
            </ul>
          ) : (
            <p>{messages.noResults}</p>
          )}
        </div>
      )}
    </div>
  )
}
