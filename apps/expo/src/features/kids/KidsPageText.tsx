import { use, useEffect, useRef } from 'react'
import type { Text } from 'react-native'

import { saidLength, splitPage, splitSaid, type KidsPerson } from './kidsCatalog'
import { FollowVoiceContext } from './KidsPageScroll'
import { PageToneContext, useKidsReading } from './kidsReading'
import { useKidsSheet } from './KidsSheet'
import { KidsText } from './KidsUi'
import { useSaidWords } from './listen/telling'

/**
 * A page's words; the first time it names someone, the name opens their card. Hard sentences are
 * dotted underneath, for a parent to see them coming, unless the reading options leave them out.
 * While Strobi tells the page, its words take his colour one by one.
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
  const { ink, link, soft, said: saidColor } = use(PageToneContext)
  const { settings } = useKidsReading()
  const length = saidLength(text, useSaidWords(page), settings.hideSensitive)
  const parts = splitPage(text, names, settings.hideSensitive)
  const total = parts.reduce((sum, part) => sum + part.text.length, 0)
  const words = useRef<Text>(null)
  const follow = use(FollowVoiceContext)
  useEffect(() => {
    if (length > 0 && words.current) follow(words.current, length / total)
  }, [length, total, follow])
  return (
    <KidsText ref={words} size={size} line={line}>
      {splitSaid(parts, settings.plainWhenTold ? 0 : length).map((part, index) => {
        const { person, sensitive, said } = part
        return person ? (
          <KidsText
            key={index}
            accessibilityRole="link"
            face="bold"
            size={size}
            line={line}
            color={said ? saidColor : link}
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
            color={said ? saidColor : ink}
            style={{
              textDecorationLine: 'underline',
              // iOS and the web only: Android draws a plain line in the letters' colour.
              textDecorationStyle: 'dotted',
              textDecorationColor: soft,
            }}
          >
            {part.text}
          </KidsText>
        ) : said ? (
          <KidsText key={index} size={size} line={line} color={saidColor}>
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
