import React from 'react'
import { VerseSlice as VerseSliceProps } from 'src/common/types'
import Box from '~common/ui/Box'
import Paragraph from '~common/ui/Paragraph'
import Text from '~common/ui/Text'
import { useVersesToContent } from '~features/plans/plan.hooks'
import Loading from '~common/Loading'
import Link from '~common/Link'
import { useTranslation } from 'react-i18next'
import { timelineSliceInBible } from '~features/resources/resourceNumbering'
import { useDefaultBibleVersion } from '../../state/useDefaultBibleVersion'

/** A passage of an event, read in the reader's Bible at the verses it numbers it with. */
const EventDetailVerse = ({ verses, language }: VerseSliceProps & { language: string }) => {
  const version = useDefaultBibleVersion()
  const { status, content } = useVersesToContent(timelineSliceInBible(verses, language, version))
  const { t } = useTranslation()

  if (status === 'Pending') {
    return (
      <Box className="overflow-hidden border-continuous h-[120px]">
        <Loading />
      </Box>
    )
  }

  if (status === 'Rejected') {
    return (
      <Box className="overflow-hidden border-continuous items-center justify-center p-[16px]">
        <Paragraph scaleLineHeight={1}>
          {t("Il semblerait que ce chapitre n'existe pas dans cette version.")}
        </Paragraph>
      </Box>
    )
  }

  if (status === 'Resolved' && content) {
    return (
      <Link {...content.viewMore}>
        <Box className="overflow-hidden border-continuous px-[16px] py-[12px] gap-[4px]">
          <Text className="text-[13px] text-grey">{content.bookName}</Text>
          <Paragraph>
            {content.verses.slice(0, 3).map(c => {
              const { h1, h2, h3, h4 } = c.Pericope
              return (
                <React.Fragment key={`${c.Verset}`}>
                  {h1 && (
                    <Paragraph scale={1.5}>
                      {h1}
                      {'\n\n'}
                    </Paragraph>
                  )}
                  {h2 && (
                    <Paragraph scale={1.3}>
                      {h2}
                      {'\n\n'}
                    </Paragraph>
                  )}
                  {h3 && (
                    <Paragraph scale={1}>
                      {h3}
                      {'\n\n'}
                    </Paragraph>
                  )}
                  {h4 && (
                    <Paragraph>
                      {h4}
                      {'\n\n'}
                    </Paragraph>
                  )}
                  <Paragraph scale={-1} scaleLineHeight={1}>
                    {c.Texte.replace(/\n/g, '')}
                  </Paragraph>
                </React.Fragment>
              )
            })}
            {content.verses.length > 3 && <Paragraph>…</Paragraph>}
          </Paragraph>
        </Box>
      </Link>
    )
  }

  return null
}

export default EventDetailVerse
