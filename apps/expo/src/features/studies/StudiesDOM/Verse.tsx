import React from 'react'
import ArrowRight from './ArrowRight'
import QuoteSourceIcon from './QuoteSourceIcon'
import type { VerseBlockPayload } from './quill-types'
import './verse.css'

/** Words quoted in a Study, over where they are read: in the Bible, or in a text about it. */
const Verse = ({
  title,
  content,
  version,
  source,
}: Pick<VerseBlockPayload, 'title' | 'content' | 'version' | 'source'>) => (
  <div className="block-verse--wrapper">
    <div className="block-verse--content">{content.trim()}</div>
    <div className="block-verse--bottom">
      {source ? (
        <>
          <div className="block-verse--source">
            <QuoteSourceIcon origin={source.origin} />
            {source.label}
          </div>
          {source.reference && (
            <div className="block-verse--verse block-verse--passage">{source.reference}</div>
          )}
        </>
      ) : (
        <>
          <div className="block-verse--verse">{title}</div>
          <div className="block-verse--version">{version}</div>
        </>
      )}
    </div>
    <div className="block-verse--arrow">
      <ArrowRight color="rgba(48, 51, 107,1.0)" />
    </div>
    <div className="block-delete" />
  </div>
)

export default Verse
