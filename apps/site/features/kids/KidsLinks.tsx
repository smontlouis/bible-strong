import SiteLink from '@/components/SiteLink'
import type { ResourceLanguage } from '../resources/publicSite'
import type { KidsPersonCard, KidsStoryCard } from './kids.functions'

// The few words the other sections say of the children's stories: the messages of the section,
// in seven languages, are not loaded for them.
const WORDS: Record<
  ResourceLanguage,
  { chapter: string; person: string; age: string; minutes: string; one: string; many: string }
> = {
  fr: {
    chapter: 'À raconter aux enfants',
    person: 'Raconté aux enfants',
    age: 'Dès {age} ans',
    minutes: '{minutes} min',
    one: '1 histoire illustrée',
    many: '{count} histoires illustrées',
  },
  en: {
    chapter: 'To tell the children',
    person: 'Told to children',
    age: 'Age {age}+',
    minutes: '{minutes} min',
    one: '1 illustrated story',
    many: '{count} illustrated stories',
  },
}

function KidsLink({
  href,
  picture,
  title,
  facts,
}: {
  href: string
  picture: string
  title: string
  facts: string
}) {
  return (
    <SiteLink className="kids-link resource-card resource-card--link" href={href}>
      <img src={picture} alt="" width={72} height={72} loading="lazy" decoding="async" />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="resource-muted mt-0.5 block text-sm">{facts}</span>
      </span>
    </SiteLink>
  )
}

/** On a chapter of the Bible, the stories told to children from it. */
export function KidsStoriesOfChapter({
  stories,
  language,
}: {
  stories: readonly KidsStoryCard[]
  language: ResourceLanguage
}) {
  const words = WORDS[language]
  return (
    <section className="mt-12">
      <h2 className="mb-3 text-xl font-semibold">{words.chapter}</h2>
      <ul className="kids-links">
        {stories.map(story => (
          <li key={story.id}>
            <KidsLink
              href={story.path}
              picture={story.picture}
              title={story.title}
              facts={`${words.age.replace('{age}', String(story.age))} · ${words.minutes.replace('{minutes}', String(story.minutes))}`}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** On the atlas page of a person, their page among the children's stories. */
export function KidsPersonLink({
  person,
  language,
}: {
  person: KidsPersonCard & { storyCount: number }
  language: ResourceLanguage
}) {
  const words = WORDS[language]
  return (
    <section className="atlas-entity__section">
      <h2 className="atlas-heading">{words.person}</h2>
      <div className="kids-links">
        <KidsLink
          href={person.path}
          picture={person.picture}
          title={person.name}
          facts={
            person.storyCount === 1
              ? words.one
              : words.many.replace('{count}', String(person.storyCount))
          }
        />
      </div>
    </section>
  )
}
