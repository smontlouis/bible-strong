import { Linking } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { CommentaryCatalogEntry } from '@bible-strong/resource-catalog/commentaries'
import Box from '~common/ui/Box'
import Card from '~common/ui/Card'
import SwitchableHTMLView from '~common/SwitchableHTMLView'
import { getCommentaryBookLabel } from './commentaryBookLabel'
import CommentaryRoomIntro from './CommentaryRoomIntro'
import StudyQuotable from '~features/studies/drag/StudyQuotable'
import StudyItem from '~features/studies/drag/StudyItem'
import { getCommentaryQuoteSource, getCommentaryStudyItem } from './commentaryQuoteSource'
import CommentaryEntryNavigation from './CommentaryEntryNavigation'
import { commentaryHrefToOsis } from './commentaryResourceParams'
import {
  getCommentaryBibleViewRoute,
  getCommentaryPassageBibleViewRoute,
} from './commentaryReferenceNavigation'
import { useAtomValue } from 'jotai/react'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { activeBibleTabVersionAtom } from '~state/tabs'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'

/** Shared article presentation for the full page and its inline preview. */
export default function CommentarySectionCard({
  entry,
  language,
  book,
  chapter,
  section,
  reference,
  onPrevious,
  onNext,
  onResourcePress,
  preview = false,
}: {
  entry: CommentaryCatalogEntry
  language: 'fr' | 'en'
  book: number
  chapter: number
  section: { id: string; rangeStartVerse: number; rangeEndVerse: number; content: string }
  /** Its passage as the Bible read names it, when it does so otherwise. */
  reference?: string
  onPrevious?: () => void
  onNext?: () => void
  onResourcePress?: () => void
  preview?: boolean
}) {
  const pushRouteOnce = usePushRouteOnce()
  // Its passages open in the version being read.
  const readingVersion = useAtomValue(activeBibleTabVersionAtom)
  const defaultVersion = useDefaultBibleVersion()
  // The commentary numbers its passages its own way: they open at the verses of the Bible shown.
  const numbering = {
    resource: `commentary:${entry.publicationId}`,
    shownVersion: readingVersion ?? defaultVersion,
  }
  const { t } = useTranslation()
  const start = section.rangeStartVerse
  const end = section.rangeEndVerse
  const quoted = {
    entry,
    language,
    book,
    chapter,
    section,
    version: numbering.shownVersion,
  }
  const article = (
    <>
      {!preview && (
        <CommentaryEntryNavigation
          hasPrevious={!!onPrevious}
          hasNext={!!onNext}
          onPrevious={() => onPrevious?.()}
          onNext={() => onNext?.()}
          reference={
            start === 0
              ? t('commentaries.resource.introduction')
              : (reference ??
                `${getCommentaryBookLabel(book)} ${chapter}:${start}${end !== start ? `–${end}` : ''}`)
          }
          referenceDisabled={start === 0}
          onReferencePress={() => {
            const route = getCommentaryPassageBibleViewRoute({
              book,
              chapter,
              startVerse: start,
              endVerse: end,
              version: readingVersion,
              numbering,
            })
            if (route) pushRouteOnce(route)
          }}
        />
      )}
      <Box className={preview ? undefined : 'mt-[14px]'}>
        <StudyQuotable source={getCommentaryQuoteSource(quoted)}>
          <SwitchableHTMLView
            value={section.content}
            onLinkPress={href => {
              const osis = commentaryHrefToOsis(href)
              const route = osis
                ? getCommentaryBibleViewRoute(osis, readingVersion, numbering)
                : undefined
              if (route) pushRouteOnce(route)
              else if (/^https?:\/\//iu.test(href)) void Linking.openURL(href)
            }}
          />
        </StudyQuotable>
      </Box>
    </>
  )
  // The preview sits on its sheet, which is already the raised surface: it takes no card.
  if (preview) return <Box>{article}</Box>
  return (
    <>
      <StudyItem item={getCommentaryStudyItem(quoted)} isPage>
        <CommentaryRoomIntro compact entry={entry} language={language} onPress={onResourcePress} />
      </StudyItem>
      <Card className="px-[18px] py-[18px]">{article}</Card>
    </>
  )
}
