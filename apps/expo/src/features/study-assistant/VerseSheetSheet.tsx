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
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import useLanguage from '~helpers/useLanguage'
import { useTheme } from '~themes/ThemeProvider'
import { requestAssistantConversation } from './assistantLaunch'
import { useAssistantMarkdownStyle } from './assistantMarkdownStyle'
import BetaChip from './BetaChip'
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
  type VerseSheetDraft,
  type VerseSheetResult,
} from './verseSheet'

/** The passage a reader asked Strobi's sheet of, from the verses in focus. */
export type VerseSheetRequest = {
  range: VerseSheetRange
  /** The verses in focus, in the reader's numbering: Strobi's follow-ups are pinned to them. */
  verseKeys: string[]
  /** The reader's Bible. */
  version: string
  /** The passage as the reader's Bible names it: « Jean 3:16 ». */
  reference: string
}

/** How often a sheet another request is writing is asked for again, and how many times. */
const IN_PROGRESS_RETRY_MS = 3000
const IN_PROGRESS_RETRIES = 10

/**
 * Strobi's sheet of the passage in focus: the essential, the context, key words of the original
 * text and, when the passage lends itself to one, a question for personal reflection; then three
 * ways into Strobi about the same passage. The reader opens it once a peek has said what is
 * stored (BibleViewer): a stored sheet shows at once, a missing one is written for Premium, its
 * text showing as Strobi writes it.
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

  const peekKey = request ? verseSheetQueryKey(request.range, language) : ['verse-sheet', 'none']
  const peek = useQuery({
    queryKey: peekKey,
    queryFn: ({ signal }) => fetchVerseSheet(request!.range, language, signal, { peek: true }),
    enabled: Boolean(request),
    retry: false,
    staleTime: current => verseSheetStaleTime(current.state.data),
  })
  const toWrite = peek.data?.status === 'missing' && peek.data.writable

  const [draft, setDraft] = useState<VerseSheetDraft | null>(null)
  const retries = useRef(0)
  const write = useQuery({
    queryKey: request
      ? verseSheetWriteKey(request.range, language)
      : ['verse-sheet', 'none', 'write'],
    queryFn: async ({ signal }) => {
      setDraft(null)
      const written = await fetchVerseSheet(request!.range, language, signal, { onDraft: setDraft })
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
      surface: t('verseSheet.surface'),
    })
    if (!context) return
    sheet.current?.dismissThen(() =>
      requestAssistantConversation(context, request.reference, question)
    )
  }
  const navigate = (route: Parameters<typeof pushRoute>[0]) =>
    sheet.current?.dismissThen(() => pushRoute(route))
  // A key word opens its Strong page; a passage the text names opens in the reader's Bible.
  const openLink = (url: string) => {
    const code = strongCodeFromLink(url)
    if (code) {
      const shown =
        peek.data?.status === 'sheet'
          ? peek.data.sheet
          : write.data?.status === 'sheet'
            ? write.data.sheet
            : undefined
      const keyword = shown?.keywords.find(item => item.code === code)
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

  const result: VerseSheetResult | undefined = toWrite ? write.data : peek.data
  // Premium ended between the peek and the writing: where Premium is sold, the paywall opens.
  const toPaywall = result?.status === 'premium-required' && premiumVisible
  useEffect(() => {
    if (toPaywall) navigate({ pathname: '/premium', params: { from: 'verse-sheet' } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toPaywall])
  const failure = toWrite ? write.error : peek.error
  const error = failure instanceof Error ? failure.message : failure ? 'SHEET_FAILED' : ''
  const loading =
    peek.isPending || (toWrite && (write.isPending || result?.status === 'in-progress'))
  const notWritten =
    result?.status === 'premium-required' || (result?.status === 'missing' && !result.writable)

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
                {t('verseSheet.title')}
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
              <SheetText parts={draft} streaming onLink={openLink} />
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
          <SheetContent sheet={result.sheet} onLink={openLink} onAsk={askStrobi} />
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

/** A text of the model put in Markdown as plain text: nothing in it reads as markup. */
const plain = (text: string) => text.replace(/([\\`*_[\]<>#|~])/g, '\\$1')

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
      parts.keywords
        .map(keyword => {
          const sound = keyword.transliteration ? ` *${plain(keyword.transliteration)}*` : ''
          return `- [**${plain(keyword.word)}**](${STRONG_LINK}${keyword.code}) ${plain(keyword.original)}${sound} — ${plain(keyword.note)}`
        })
        .join('\n')
    )
  if (parts.reflection) section(t('verseSheet.reflection'), plain(parts.reflection))
  return blocks.join('\n\n')
}

/** The sheet's text, in the Markdown of Strobi's answers. */
function SheetText({
  parts,
  streaming,
  onLink,
}: {
  parts: SheetParts
  streaming?: boolean
  onLink: (url: string) => void
}) {
  const { t } = useTranslation()
  const markdownStyle = useAssistantMarkdownStyle()
  return (
    <StreamdownText
      markdown={linkifyBibleReferences(prepareMarkdown(sheetMarkdown(parts, t)))}
      flavor="github"
      selectable={!streaming}
      md4cFlags={{ latexMath: false }}
      onLinkPress={({ url }) => onLink(url)}
      markdownStyle={markdownStyle}
    />
  )
}

/** The sheet as an answer of Strobi, then where to go further with it. */
function SheetContent({
  sheet,
  onLink,
  onAsk,
}: {
  sheet: VerseSheet
  onLink: (url: string) => void
  onAsk: (question?: string) => void
}) {
  const { t } = useTranslation()
  // As under an answer of the assistant: a question picked is asked at once, the last one opens
  // the composer.
  const follow = [
    { label: t('verseSheet.followLightQuestion'), question: t('verseSheet.followLightQuestion') },
    {
      label: t('verseSheet.followContextQuestion'),
      question: t('verseSheet.followContextQuestion'),
    },
    { label: t('verseSheet.followAsk'), question: undefined },
  ]
  return (
    <Box>
      <SheetText parts={sheet} onLink={onLink} />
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
