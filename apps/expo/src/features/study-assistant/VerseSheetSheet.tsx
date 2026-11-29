import type { ChapterIntro } from '@bible-strong/ai-contract/chapter-intro'
import type { VerseSheet, VerseSheetRange } from '@bible-strong/ai-contract/verse-sheet'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator } from 'react-native'
import Sheet from '~common/ModalSheet'
import { SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import { StreamdownText } from 'react-native-streamdown'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import Button from '~common/ui/Button'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { getBibleViewRouteForStrongOsisReference } from '~features/lexique/strongReferenceNavigation'
import { usePremiumVisible } from '~features/premium/premiumVisibility'
import { getBook } from '~helpers/bibleBookCatalog'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import useLanguage from '~helpers/useLanguage'
import { useTheme } from '~themes/ThemeProvider'
import { requestAssistantConversation } from './assistantLaunch'
import { useAssistantMarkdownStyle } from './assistantMarkdownStyle'
import BetaChip from './BetaChip'
import {
  chapterIntroQueryKey,
  chapterIntroWriteKey,
  fetchChapterIntro,
  movementPlace,
  type ChapterIntroDraft,
  type IntroChapter,
} from './chapterIntro'
import { linkifyBibleReferences, passageOsisFromLink } from './linkifyBibleReferences'
import { prepareMarkdown } from './markdown'
import { passageContext } from './resourceContext'
import StrobiAvatar from './StrobiAvatar'
import {
  fetchVerseSheet,
  verseSheetLanguage,
  verseSheetQueryKey,
  verseSheetStaleTime,
  verseSheetWriteKey,
  type StudyDocumentResult,
  type VerseSheetDraft,
} from './verseSheet'

/** What Strobi wrote for the reader: the sheet of the verses in focus, or a chapter's introduction. */
export type StrobiDocument =
  | { kind: 'verse'; range: VerseSheetRange }
  /** `target` is the chapter in `org`; `book` and `chapter` are the reader's. */
  | { kind: 'chapter'; target: IntroChapter; book: number; chapter: number }

/** A document a reader asked for, with the passage it is about. */
export type VerseSheetRequest = {
  document: StrobiDocument
  /** The verses it is about, in the reader's numbering: Strobi's follow-ups are pinned to them. */
  verseKeys: string[]
  /** The reader's Bible. */
  version: string
  /** The passage as the reader's Bible names it: « Jean 3:16 », « Jean 3 ». */
  reference: string
}

/** How often a sheet another request is writing is asked for again, and how many times. */
const IN_PROGRESS_RETRY_MS = 3000
const IN_PROGRESS_RETRIES = 10

type Parts = (VerseSheetDraft | ChapterIntroDraft) & Record<string, unknown>
type Shown = VerseSheet | ChapterIntro

/**
 * What Strobi wrote once for every reader, read as one of its answers: the sheet of the passage
 * in focus (the essential, the context, key words, a reflection) or the introduction of the
 * chapter (where it stands, its moments, what to look at, a reflection); then three ways into
 * Strobi about it. The reader opens it once a peek has said what is stored (BibleViewer): a stored
 * one shows at once, a missing one is written for Premium, its text showing as Strobi writes it.
 */
export default function VerseSheetSheet({
  request,
  onClose,
}: {
  request: VerseSheetRequest | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const language = verseSheetLanguage(useLanguage())
  const sheet = useRef<SheetRef>(null)
  const pushRoute = usePushRouteOnce()
  const premiumVisible = usePremiumVisible()
  const queryClient = useQueryClient()
  useEffect(() => {
    if (request) sheet.current?.present()
  }, [request])

  const document = request?.document
  const peekKey = !document
    ? ['verse-sheet', 'none']
    : document.kind === 'verse'
      ? verseSheetQueryKey(document.range, language)
      : chapterIntroQueryKey(document.target, language)
  const fetchDocument = (
    signal: AbortSignal,
    options: { peek?: boolean; onDraft?: (draft: Parts | null) => void }
  ): Promise<StudyDocumentResult<Shown>> =>
    document!.kind === 'verse'
      ? fetchVerseSheet(document!.range, language, signal, options)
      : fetchChapterIntro(document!.target, language, signal, options)
  const peek = useQuery({
    queryKey: peekKey,
    queryFn: ({ signal }) => fetchDocument(signal, { peek: true }),
    enabled: Boolean(request),
    retry: false,
    staleTime: current => verseSheetStaleTime(current.state.data),
  })
  const toWrite = peek.data?.status === 'missing' && peek.data.writable

  const [draft, setDraft] = useState<Parts | null>(null)
  const retries = useRef(0)
  const write = useQuery({
    queryKey: !document
      ? ['verse-sheet', 'none', 'write']
      : document.kind === 'verse'
        ? verseSheetWriteKey(document.range, language)
        : chapterIntroWriteKey(document.target, language),
    queryFn: async ({ signal }) => {
      setDraft(null)
      const written = await fetchDocument(signal, { onDraft: setDraft })
      // Written once, the sheet is what every later peek of the passage finds.
      if (written.status === 'sheet') queryClient.setQueryData(peekKey, written)
      return written
    },
    enabled: Boolean(request) && toWrite,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: current =>
      current.state.data?.status === 'in-progress' && retries.current++ < IN_PROGRESS_RETRIES
        ? IN_PROGRESS_RETRY_MS
        : false,
  })
  useEffect(() => {
    retries.current = 0
    setDraft(null)
  }, [request])

  const askStrobi = (question?: string) => {
    if (!request) return
    const context = passageContext({
      verses: request.verseKeys,
      version: request.version,
      surface: t(document?.kind === 'chapter' ? 'chapterIntro.surface' : 'verseSheet.surface'),
    })
    if (!context) return
    requestAssistantConversation(context, request.reference, question)
  }
  // A page opens above the sheet, which is still there when the reader comes back (2026-11-29:
  // the Strong page, Strobi and the reader's verses, tried on iOS without the collision the
  // sheet's dismissThen guards against).
  const navigate = (route: Parameters<typeof pushRoute>[0]) => pushRoute(route)
  // A key word opens its Strong page, a moment of the chapter its verses, and a passage the text
  // names opens in the reader's Bible.
  const openLink = (url: string) => {
    const moment = momentFromLink(url)
    if (moment && request) {
      const [chapter, from, to] = moment
      navigate({
        pathname: '/bible-view',
        params: {
          contextDisplayMode: 'focused',
          book: JSON.stringify(getBook(document?.kind === 'chapter' ? document.book : 1)),
          chapter: String(chapter),
          verse: String(from),
          focusVerses: JSON.stringify(
            Array.from({ length: to - from + 1 }, (_, index) => from + index)
          ),
          version: request.version,
        },
      })
      return
    }
    const code = strongCodeFromLink(url)
    if (code) {
      const shown =
        peek.data?.status === 'sheet'
          ? peek.data.sheet
          : write.data?.status === 'sheet'
            ? write.data.sheet
            : undefined
      const keywords = !shown
        ? []
        : 'keywords' in shown
          ? shown.keywords
          : shown.notice.flatMap(item => (item.keyword ? [item.keyword] : []))
      const keyword = keywords.find(item => item.code === code)
      if (keyword)
        navigate({
          pathname: '/strong',
          params: {
            identityKind: keyword.kind,
            identityCode: keyword.code,
            book: String(keyword.code.startsWith('G') ? 40 : 1),
            reference: keyword.code,
          },
        })
      return
    }
    const osis = passageOsisFromLink(url)
    const route = osis ? getBibleViewRouteForStrongOsisReference(osis) : undefined
    if (route && request)
      navigate({ ...route, params: { ...route.params, version: request.version } })
  }

  const result: StudyDocumentResult<Shown> | undefined = toWrite ? write.data : peek.data
  // Premium ended between the peek and the writing: where Premium is sold, the paywall opens.
  const toPaywall = result?.status === 'premium-required' && premiumVisible
  useEffect(() => {
    if (toPaywall)
      navigate({
        pathname: '/premium',
        params: { from: document?.kind === 'chapter' ? 'chapter-intro' : 'verse-sheet' },
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toPaywall])
  const failure = toWrite ? write.error : peek.error
  const error = failure instanceof Error ? failure.message : failure ? 'SHEET_FAILED' : ''
  const loading =
    peek.isPending || (toWrite && (write.isPending || result?.status === 'in-progress'))
  const notWritten =
    result?.status === 'premium-required' || (result?.status === 'missing' && !result.writable)
  // The text of the document, or of the one being written, in the Markdown of Strobi's answers.
  const markdown = (parts: Parts | Shown) =>
    document?.kind === 'chapter' && request
      ? introMarkdown(parts as ChapterIntroDraft | ChapterIntro, t, start =>
          movementPlace(document.book, document.target, start, request.version, document.chapter)
        )
      : sheetMarkdown(parts as SheetParts, t)
  const follow =
    document?.kind === 'chapter'
      ? [t('chapterIntro.followExplainQuestion'), t('chapterIntro.followContextQuestion')]
      : [t('verseSheet.followLightQuestion'), t('verseSheet.followContextQuestion')]

  return (
    <Sheet
      ref={sheet}
      snapPoints={[0.6, 1]}
      onDismiss={onClose}
      header={
        // The assistant's own header: its title, then the beta mark right after it.
        <SheetHeader>
          <Box className="min-h-[54px] justify-center px-5 py-2">
            <HStack className="items-center gap-2">
              <Text
                accessibilityRole="header"
                className="shrink text-[16px] font-bold"
                numberOfLines={1}
              >
                {t(document?.kind === 'chapter' ? 'chapterIntro.title' : 'verseSheet.title')}
              </Text>
              <BetaChip />
            </HStack>
            {request ? <Text className="text-grey text-[13px]">{request.reference}</Text> : null}
          </Box>
        </SheetHeader>
      }
    >
      <SheetScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 40 }}>
        {loading && !error ? (
          toWrite && draft ? (
            <Box accessibilityLiveRegion="polite">
              <SheetText markdown={markdown(draft)} streaming onLink={openLink} />
              <HStack className="mt-4 items-center gap-2">
                <StrobiAvatar animation="thinking" size={28} settleAfterMs={0} />
                <ActivityIndicator />
              </HStack>
            </Box>
          ) : toWrite ? (
            <Notice animation="thinking" title={t('verseSheet.writing')} busy />
          ) : (
            <Box className="items-center pt-8">
              <ActivityIndicator />
            </Box>
          )
        ) : error === 'SIGN_IN_REQUIRED' ? (
          <Notice
            animation="idle"
            title={t('verseSheet.signIn')}
            action={{
              label: t('verseSheet.signInAction'),
              onPress: () => navigate({ pathname: '/login' }),
            }}
          />
        ) : error ? (
          <Notice
            animation="sleeping"
            title={t('verseSheet.failed')}
            action={{
              label: t('verseSheet.retry'),
              onPress: () => void (toWrite ? write.refetch() : peek.refetch()),
            }}
          />
        ) : result?.status === 'sheet' ? (
          <SheetContent
            markdown={markdown(result.sheet)}
            questions={follow}
            onLink={openLink}
            onAsk={askStrobi}
          />
        ) : notWritten ? (
          // Where Premium is sold the paywall opened instead of this sheet.
          toPaywall ? null : (
            <Notice
              animation="idle"
              title={t('verseSheet.notYet')}
              secondary={{ label: t('verseSheet.askInstead'), onPress: () => askStrobi() }}
            />
          )
        ) : result?.status === 'daily-limit' ? (
          <Notice
            animation="sleeping"
            title={t('verseSheet.dailyLimit')}
            secondary={{ label: t('verseSheet.askInstead'), onPress: () => askStrobi() }}
          />
        ) : result?.status === 'unavailable' ? (
          <Notice
            animation="idle"
            title={t('verseSheet.unavailable')}
            secondary={{ label: t('verseSheet.askInstead'), onPress: () => askStrobi() }}
          />
        ) : null}
      </SheetScrollView>
    </Sheet>
  )
}

/** Strobi, a sentence and what the reader may do: while a sheet is written, or instead of one. */
function Notice({
  animation,
  title,
  text,
  busy,
  action,
  secondary,
}: {
  animation: 'thinking' | 'idle' | 'sleeping'
  title: string
  text?: string
  busy?: boolean
  action?: { label: string; onPress: () => void }
  secondary?: { label: string; onPress: () => void }
}) {
  const theme = useTheme()
  return (
    <Box accessibilityLiveRegion="polite" className="items-center px-2 pt-4">
      <StrobiAvatar animation={animation} size={96} settleAfterMs={busy ? 0 : 4000} />
      <Text className="mt-2 text-center text-[16px] font-semibold">{title}</Text>
      {text ? (
        <Text className="text-grey mt-1 text-center text-[14px] leading-[20px]">{text}</Text>
      ) : null}
      {busy ? (
        <Box className="mt-3">
          <ActivityIndicator color={theme.colors.grey} />
        </Box>
      ) : null}
      {action ? (
        <Box className="mt-4 self-stretch">
          <Button fullWidth onPress={action.onPress}>
            {action.label}
          </Button>
        </Box>
      ) : null}
      {secondary ? (
        <TouchableBox
          accessibilityRole="button"
          onPress={secondary.onPress}
          className="mt-3 px-3 py-2"
        >
          <Text className="text-link text-[15px] font-semibold">{secondary.label}</Text>
        </TouchableBox>
      ) : null}
    </Box>
  )
}

/** What the sheet's text shows: a whole sheet, or the blocks of one being written. */
type SheetParts = Omit<VerseSheetDraft, 'reflection'> & {
  reflection?: string | null
  keywords?: VerseSheet['keywords']
}

const STRONG_LINK = 'strong:'
const strongCodeFromLink = (url: string) =>
  url.startsWith(STRONG_LINK) ? url.slice(STRONG_LINK.length) : undefined

/** A moment of a chapter: `moment:<chapter>:<first verse>-<last verse>` in the reader's Bible. */
const MOMENT_LINK = 'moment:'
const momentFromLink = (url: string) => {
  const match = /^moment:(\d+):(\d+)-(\d+)$/.exec(url)
  return match ? (match.slice(1).map(Number) as [number, number, number]) : undefined
}

/** A text of the model put in Markdown as plain text: nothing in it reads as markup. */
const plain = (text: string) => text.replace(/([\\`*_[\]<>#|~])/g, '\\$1')

/** A key word as the list shows it: the word (a link to its Strong page), the original, the note. */
const keywordLine = (
  keyword: { word: string; code: string; original: string; transliteration: string },
  note: string
) => {
  const sound = keyword.transliteration ? ` *${plain(keyword.transliteration)}*` : ''
  return `- [**${plain(keyword.word)}**](${STRONG_LINK}${keyword.code}) ${plain(keyword.original)}${sound} — ${plain(note)}`
}

/**
 * The sheet as Strobi's answers read: each block under a heading, the key words as a list whose
 * word opens its Strong page. A sheet being written has its text blocks only, in the same places.
 */
function sheetMarkdown(parts: SheetParts, t: (key: string) => string) {
  const blocks: string[] = []
  const section = (title: string, body: string) => blocks.push(`### ${title}\n\n${body}`)
  if (parts.essential) section(t('verseSheet.essential'), plain(parts.essential))
  if (parts.context) section(t('verseSheet.context'), plain(parts.context))
  if (parts.keywords?.length)
    section(
      t('verseSheet.keywords'),
      parts.keywords.map(keyword => keywordLine(keyword, keyword.note)).join('\n')
    )
  if (parts.reflection) section(t('verseSheet.reflection'), plain(parts.reflection))
  return blocks.join('\n\n')
}

/**
 * The introduction as Strobi's answers read: where the chapter stands, its moments as a list (each
 * with where it begins in the reader's Bible, a link to its verses), what to look at (a word as a
 * key word), the reflection. One being written has what has come, in the same places.
 */
function introMarkdown(
  parts: ChapterIntroDraft | ChapterIntro,
  t: (key: string) => string,
  placeOf: (start: number) => ReturnType<typeof movementPlace>
) {
  const blocks: string[] = []
  const section = (title: string, body: string) => blocks.push(`### ${title}\n\n${body}`)
  if (parts.before) section(t('chapterIntro.before'), plain(parts.before))
  const movements = parts.movements ?? []
  if (movements.length)
    section(
      t('chapterIntro.movements'),
      movements
        .map((movement, index) => {
          const place = placeOf(movement.start)
          const next = movements[index + 1] && placeOf(movements[index + 1].start)
          const last = next && next.chapter === place?.chapter ? next.verse - 1 : place?.verse
          const where = place
            ? ` ([${place.label.includes(':') ? place.label : `${t('chapterIntro.verse')} ${place.label}`}](${MOMENT_LINK}${place.chapter}:${place.verse}-${Math.max(place.verse, last ?? place.verse)}))`
            : ''
          return `- **${plain(movement.title)}**${where}${movement.summary ? ` — ${plain(movement.summary)}` : ''}`
        })
        .join('\n')
    )
  const notice = (parts.notice ?? []).map(item =>
    typeof item === 'string'
      ? `- ${plain(item)}`
      : item.keyword
        ? keywordLine(item.keyword, item.text)
        : `- ${plain(item.text)}`
  )
  if (notice.length) section(t('chapterIntro.notice'), notice.join('\n'))
  if (parts.reflection) section(t('verseSheet.reflection'), plain(parts.reflection))
  return blocks.join('\n\n')
}

/** The document's text, in the Markdown of Strobi's answers. */
function SheetText({
  markdown,
  streaming,
  onLink,
}: {
  markdown: string
  streaming?: boolean
  onLink: (url: string) => void
}) {
  const markdownStyle = useAssistantMarkdownStyle()
  return (
    <StreamdownText
      markdown={linkifyBibleReferences(prepareMarkdown(markdown))}
      flavor="github"
      selectable={!streaming}
      md4cFlags={{ latexMath: false }}
      onLinkPress={({ url }) => onLink(url)}
      markdownStyle={markdownStyle}
    />
  )
}

/** The document as an answer of Strobi, then where to go further with it. */
function SheetContent({
  markdown,
  questions,
  onLink,
  onAsk,
}: {
  markdown: string
  /** The two questions sent at once; a third entry opens the composer. */
  questions: string[]
  onLink: (url: string) => void
  onAsk: (question?: string) => void
}) {
  const { t } = useTranslation()
  // As under an answer of the assistant: a question picked is asked at once, the last one opens
  // the composer.
  const follow = [
    ...questions.map(question => ({ label: question, question })),
    { label: t('verseSheet.followAsk'), question: undefined },
  ]
  return (
    <Box>
      <SheetText markdown={markdown} onLink={onLink} />
      <Text className="text-grey mt-3 text-[12px]">{t('verseSheet.disclaimer')}</Text>
      <Box
        className="mt-5 gap-2"
        accessibilityRole="list"
        accessibilityLabel={t('verseSheet.follow')}
      >
        <Text className="text-grey text-[13px]">{t('verseSheet.follow')}</Text>
        {follow.map(item => (
          <TouchableBox
            key={item.label}
            accessibilityRole="button"
            onPress={() => onAsk(item.question)}
            className="bg-light-grey flex-row items-center gap-3 rounded-[12px] px-4 py-3"
          >
            <FeatherIcon name="corner-down-right" size={15} color="grey" />
            <Text className="flex-1 text-[15px] leading-[20px]">{item.label}</Text>
          </TouchableBox>
        ))}
      </Box>
    </Box>
  )
}
