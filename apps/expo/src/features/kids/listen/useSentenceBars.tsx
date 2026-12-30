import { useState, type RefObject } from 'react'
import { View, type Text, type TextLayoutEvent } from 'react-native'

import type { PagePart } from '../kidsCatalog'
import { KidsText } from '../KidsUi'
import { cutParts, placedLines, stretches, type Bar, type Line } from './sentenceBars'

export type SentenceBarsProps = {
  words: RefObject<Text | null>
  parts: PagePart[]
  /** Its characters; none when nothing is told. */
  sentence: [from: number, to: number]
  size: number
  line: number
}

/**
 * Where a sentence lies in its page. The apps tell the lines of a text, not where in a line a
 * sentence starts: its pieces are laid out once more, unseen, for their widths.
 */
export const useSentenceBars = ({ parts, sentence, size, line }: SentenceBarsProps) => {
  const [lines, setLines] = useState<Line[]>([])
  const [widths, setWidths] = useState<Record<string, number>>({})
  const text = parts.map(part => part.text).join('')
  // The same words in other letters have other widths.
  const scale = `${size} ${text.length}`

  const pieces = stretches(lines, sentence)
  const width = (from: number, to: number) => widths[`${scale} ${from} ${to}`]
  const wanted = pieces.flatMap(({ line, start, end }) => [
    [line.from, end],
    // What precedes it in its line ends with a space, which a device may not count.
    ...(start > line.from
      ? [
          [line.from, line.to],
          [start, line.to],
        ]
      : []),
  ])
  const bars = pieces.flatMap(({ line, start, end }): Bar[] => {
    const right = width(line.from, end)
    const before = start > line.from ? width(line.from, line.to) - width(start, line.to) : 0
    return right > before
      ? [{ left: line.x + before, top: line.y, width: right - before, height: line.height }]
      : []
  })
  const missing = [...new Map(wanted.map(range => [range.join(' '), range])).values()].filter(
    ([from, to]) => width(from, to) === undefined
  )

  return {
    // Whole or not at all.
    bars: missing.length ? [] : bars,
    onTextLayout: ({ nativeEvent }: TextLayoutEvent) => {
      const next = placedLines(text, nativeEvent.lines)
      if (JSON.stringify(next) !== JSON.stringify(lines)) setLines(next)
    },
    probes: missing.length > 0 && (
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', width: 4000, alignItems: 'flex-start', opacity: 0 }}
      >
        {missing.map(([from, to]) => (
          <KidsText
            key={`${scale} ${from} ${to}`}
            size={size}
            line={line}
            onLayout={({ nativeEvent: { layout } }) =>
              setWidths(known => ({ ...known, [`${scale} ${from} ${to}`]: layout.width }))
            }
          >
            {cutParts(parts, from, to).map((part, index) =>
              part.person ? (
                <KidsText key={index} face="bold" size={size} line={line}>
                  {part.text}
                </KidsText>
              ) : (
                part.text
              )
            )}
          </KidsText>
        ))}
      </View>
    ),
  }
}
