import ResourceIconDOM from '~common/icons/ResourceIconDOM'
import EntityTypeIcon from './EntityTypeIcon'
import type { StudyQuoteSource } from '../studyQuotes'

const QuoteSourceIcon = ({ origin }: Pick<StudyQuoteSource, 'origin'>) =>
  origin && (
    <span className="block-entity--icon">
      {origin.type === 'commentary' ? (
        <ResourceIconDOM kind="commentary" />
      ) : (
        <EntityTypeIcon type={origin.endpoint.type} />
      )}
    </span>
  )

export default QuoteSourceIcon
