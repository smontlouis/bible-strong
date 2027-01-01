import EntityTypeIcon from './EntityTypeIcon'
import QuoteSourceIcon from './QuoteSourceIcon'
import StudyCard from './StudyCard'
import type { VerseBlockPayload } from './quill-types'

/** Words quoted in a Study, over where they are read: in the Bible, or in a text about it. */
const Verse = ({
  title,
  content,
  version,
  source,
}: Pick<VerseBlockPayload, 'title' | 'content' | 'version' | 'source'>) => {
  const quote = content.trim()
  if (!source) {
    return (
      <StudyCard
        kind="verse"
        icon={<EntityTypeIcon type="verse" />}
        quote={quote}
        name={title}
        detail={version}
      />
    )
  }
  const { origin } = source
  return (
    <StudyCard
      kind={origin?.type === 'commentary' ? 'commentary' : (origin?.endpoint.type ?? 'default')}
      icon={<QuoteSourceIcon origin={origin} />}
      quote={quote}
      name={source.label}
      detail={source.reference}
      isPassage
    />
  )
}

export default Verse
