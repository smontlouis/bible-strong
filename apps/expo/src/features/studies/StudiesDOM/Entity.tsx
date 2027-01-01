import { getStudyEntityBlockDescription, type StudyEntityEmbedPayload } from '../studyEntityEmbeds'
import EntityTypeIcon from './EntityTypeIcon'
import Strong from './Strong'
import StudyCard from './StudyCard'
import Verse from './Verse'

export const EntityBlock = (payload: StudyEntityEmbedPayload) => {
  const { endpoint, display } = payload

  if (endpoint.type === 'verse') {
    return (
      <Verse
        title={display.title}
        content={display.description || display.subtitle || ''}
        version={display.chip || display.subtitle || endpoint.version || ''}
      />
    )
  }

  if (endpoint.type === 'strong') {
    return (
      <Strong
        title={display.title}
        codeStrong={display.chip || endpoint.code}
        phonetique={display.subtitle}
        original={display.description}
      />
    )
  }

  return (
    <StudyCard
      kind={endpoint.type}
      icon={<EntityTypeIcon type={endpoint.type} />}
      name={display.title}
      detail={display.typeLabel}
      description={getStudyEntityBlockDescription(payload)}
    />
  )
}
