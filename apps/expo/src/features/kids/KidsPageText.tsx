import { splitNames, type KidsPerson } from './kidsCatalog'
import { useKidsSheet } from './KidsSheet'
import { KIDS } from './kidsTheme'
import { KidsText } from './KidsUi'

/** A page's words; the first time it names someone, the name opens their card. */
const KidsPageText = ({
  text,
  names,
  size,
  line = 1.55,
}: {
  text: string
  names: { person: KidsPerson; words: string[] }[]
  size: number
  line?: number
}) => {
  const sheet = useKidsSheet()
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
            color={KIDS.orange}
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
