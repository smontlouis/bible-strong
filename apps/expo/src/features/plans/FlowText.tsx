import { NumberFlow } from 'number-flow-react-native'
import type { TextStyle } from 'react-native'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import Text from '~common/ui/Text'
import { resolveFontFamily } from '~themes/styleValues'
import { useTheme } from '~themes/ThemeProvider'

type Tone = 'default' | 'grey' | 'quart' | 'reverse' | 'link'

/** The style of a number that rolls, in the interface face like any text. */
export const useFlowStyle = ({
  size,
  bold,
  tone = 'default',
}: {
  size: number
  bold?: boolean
  tone?: Tone
}): TextStyle => {
  const theme = useTheme()
  return {
    fontFamily: resolveFontFamily(theme.fontFamily.text),
    fontSize: size,
    fontWeight: bold ? '700' : '400',
    color: theme.colors[tone],
  }
}

/** The digits of a number as written, kept whole: no grouping, leading zeros kept ("05"). */
const digitsFormat = (digits: string): Intl.NumberFormatOptions => ({
  useGrouping: false,
  minimumIntegerDigits: digits.length,
})

/**
 * A line of text whose numbers roll when they change (« ≈ 11 min par jour · fin le 9 déc. 2027 »):
 * every run of digits rolls on its own, the words around them stay. The words wrap like a text,
 * and the whole line reads as one sentence to a screen reader.
 */
export const FlowText = ({
  text,
  size,
  bold,
  tone,
  className,
}: {
  text: string
  size: number
  bold?: boolean
  tone?: Tone
  /** The line's own layout, such as `justify-center`. */
  className?: string
}) => {
  const style = useFlowStyle({ size, bold, tone })
  const parts = text.split(/(\d+)/).filter(Boolean)
  return (
    <Box
      accessible
      accessibilityRole="text"
      accessibilityLabel={text}
      className={twMerge('flex-row flex-wrap items-center', className)}
    >
      {parts.map((part, index) =>
        /^\d+$/.test(part) ? (
          <NumberFlow key={index} value={Number(part)} format={digitsFormat(part)} style={style} />
        ) : (
          // Word by word, so that a long line wraps between words.
          (part.match(/\S+\s*|\s+/g) ?? []).map((word, at) => (
            <Text key={`${index}-${at}`} style={style}>
              {word}
            </Text>
          ))
        )
      )}
    </Box>
  )
}
