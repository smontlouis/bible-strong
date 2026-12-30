import { use, useEffect, useRef } from 'react'
import type { Text } from 'react-native'

import { saidLength, saidSentence, splitPage, splitSaid, type KidsPerson } from './kidsCatalog'
import { FollowVoiceContext } from './KidsPageScroll'
import { PageToneContext, useKidsReading } from './kidsReading'
import { useKidsSheet } from './KidsSheet'
import { KidsText } from './KidsUi'
import { useSaidWords } from './listen/telling'

/**
 * A page's words; the first time it names someone, the name opens their card. Hard sentences are
 * dotted underneath, for a parent to see them coming, unless the reading options leave them out.
 * While Strobi tells the page, the sentence he says is lit, and its words take the orange of the
 * section one by one.
 */
const KidsPageText = ({
  page,
  text,
  names,
  size,
  line,
}: {
  page: number
  text: string
  names: { person: KidsPerson; words: string[] }[]
  size: number
  line: number
}) => {
  const sheet = useKidsSheet()
  const { ink, link, soft, said: saidColor, telling } = use(PageToneContext)
  const { settings } = useKidsReading()
  const saidWords = useSaidWords(page)
  const length = saidLength(text, saidWords, settings.hideSensitive)
  const sentence = saidSentence(text, saidWords, settings.hideSensitive)
  const parts = splitPage(text, names, settings.hideSensitive)
  const total = parts.reduce((sum, part) => sum + part.text.length, 0)
  const words = useRef<Text>(null)
  const follow = use(FollowVoiceContext)
  useEffect(() => {
    if (length > 0 && words.current) follow(words.current, length / total)
  }, [length, total, follow])
  return (
    <KidsText ref={words} size={size} line={line}>
      {(settings.plainWhenTold ? splitSaid(parts, 0) : splitSaid(parts, length, sentence)).map(
        (part, index) => {
          const { person, sensitive, current } = part
          const said = part.said && current
          const light = current ? { backgroundColor: telling } : undefined
          return person ? (
            <KidsText
              key={index}
              accessibilityRole="link"
              face="bold"
              size={size}
              line={line}
              color={said ? saidColor : link}
              style={{ textDecorationLine: 'underline', ...light }}
              onPress={() => sheet.open({ type: 'person', person })}
            >
              {part.text}
            </KidsText>
          ) : sensitive ? (
            <KidsText
              key={index}
              size={size}
              line={line}
              color={said ? saidColor : ink}
              style={{
                textDecorationLine: 'underline',
                // iOS and the web only: Android draws a plain line in the letters' colour.
                textDecorationStyle: 'dotted',
                textDecorationColor: soft,
                ...light,
              }}
            >
              {part.text}
            </KidsText>
          ) : current ? (
            <KidsText
              key={index}
              size={size}
              line={line}
              color={said ? saidColor : ink}
              style={light}
            >
              {part.text}
            </KidsText>
          ) : (
            part.text
          )
        }
      )}
    </KidsText>
  )
}

export default KidsPageText
