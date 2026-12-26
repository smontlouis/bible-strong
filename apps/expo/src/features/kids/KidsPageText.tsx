import { splitNames, type KidsPerson } from './kidsCatalog'
import { use } from 'react'
import { PageToneContext } from './kidsReading'
import { useKidsSheet } from './KidsSheet'
import { KidsText } from './KidsUi'

/** A page's words; the first time it names someone, the name opens their card. */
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
  const { link } = use(PageToneContext)
  return (
    <KidsText size={size} line={line}>
      {splitNames(text, names).map((part, index) => {
        const { person } = part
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
        ) : (
          part.text
        )
      })}
    </KidsText>
  )
}

export default KidsPageText
