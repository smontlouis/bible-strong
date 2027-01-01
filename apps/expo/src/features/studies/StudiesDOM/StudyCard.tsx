import type { ReactNode } from 'react'
import { ChevronIcon, TrashIcon } from './StudyCardIcons'
import './study-card.css'

/**
 * What a Study holds from elsewhere, always drawn the same way: the words quoted, if any, then what
 * it is and where it comes from. `kind` gives the color of its universe.
 */
const StudyCard = ({
  kind,
  icon,
  quote,
  name,
  detail,
  isPassage,
  description,
}: {
  kind: string
  icon?: ReactNode
  quote?: string
  name: string
  detail?: string
  /** The detail is a passage, opened by itself. */
  isPassage?: boolean
  description?: string
}) => (
  <div className="study-card" data-kind={kind}>
    {quote && <div className="study-card--quote">{quote}</div>}
    <div className="study-card--line">
      {icon && <span className="study-card--icon">{icon}</span>}
      <span className="study-card--name">{name}</span>
      {detail && (
        <span className={`study-card--detail${isPassage ? ' block-verse--passage' : ''}`}>
          {detail}
        </span>
      )}
      <span className="study-card--actions">
        <span className="block-delete">
          <TrashIcon />
        </span>
        <span className="study-card--open">
          <ChevronIcon />
        </span>
      </span>
    </div>
    {description && <div className="study-card--description">{description}</div>}
  </div>
)

export default StudyCard
