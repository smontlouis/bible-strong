import { splitHelpLabels } from '@bible-strong/help-guide'
import Text, { type TextProps } from '~common/ui/Text'

/** A sentence of a card, the names of the buttons in bold as they are written in the app. */
const HelpText = ({ text, ...props }: { text: string } & Omit<TextProps, 'children'>) => (
  <Text {...props}>
    {splitHelpLabels(text).map((part, index) =>
      part.label ? (
        <Text key={index} className="font-semibold">
          {part.text}
        </Text>
      ) : (
        part.text
      )
    )}
  </Text>
)

export default HelpText
