import EntityTypeIcon from './EntityTypeIcon'
import StudyCard from './StudyCard'

type StrongProps = {
  title: string
  codeStrong?: string | number
  phonetique?: string
  original?: string
}

const Strong = ({ title, codeStrong, phonetique, original }: StrongProps) => (
  <StudyCard
    kind="strong"
    icon={<EntityTypeIcon type="strong" />}
    name={title}
    detail={[original, phonetique, codeStrong].filter(Boolean).join(' · ')}
  />
)

export default Strong
