import { splitPage, type KidsPerson } from './kidsCatalog'
import { use } from 'react'
import { PageToneContext, useKidsReading } from './kidsReading'
import { useKidsSheet } from './KidsSheet'
import { KidsText } from './KidsUi'

/**
 * A page's words; the first time it names someone, the name opens their card. Hard sentences are
 * dotted underneath, for a parent to see them coming, unless the reading options leave them out.
 */
const KidsPageText = ({
  text,
  names,
  size,
  line,
}: {
  text: string
  names: { person: KidsPerson; words: string[] }[]
  size: number
  line: number
}) => {
  const sheet = useKidsSheet()
  const { ink, link, soft } = use(PageToneContext)
  const { settings } = useKidsReading()
  return (
    <KidsText size={size} line={line}>
      {splitPage(text, names, settings.hideSensitive).map((part, index) => {
        const { person, sensitive } = part
        return person ? (
          <KidsText
            key={index}
            accessibilityRole="link"
            face="bold"
            size={size}
            line={line}
            color={link}
            style={{ textDecorationLine: 'underline' }}
            onPress={() => sheet.open({ type: 'person', person })}
          >
            {part.text}
          </KidsText>
        ) : sensitive ? (
          <KidsText
            key={index}
            size={size}
            line={line}
            color={ink}
            style={{
              textDecorationLine: 'underline',
              // iOS and the web only: Android draws a plain line in the letters' colour.
              textDecorationStyle: 'dotted',
              textDecorationColor: soft,
            }}
          >
            {part.text}
          </KidsText>
        ) : (
          part.text
        )
      })}
    </KidsText>
  )
}

export default KidsPageText
