import ResourceIconDOM from '~common/icons/ResourceIconDOM'
import EntityTypeIcon from './EntityTypeIcon'
import type { StudyQuoteSource } from '../studyQuotes'

const QuoteSourceIcon = ({ origin }: Pick<StudyQuoteSource, 'origin'>) => {
  if (!origin) return null
  return origin.type === 'commentary' ? (
    <ResourceIconDOM kind="commentary" />
  ) : (
    <EntityTypeIcon type={origin.endpoint.type} />
  )
}

export default QuoteSourceIcon
