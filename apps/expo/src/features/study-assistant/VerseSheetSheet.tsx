import type { VerseSheet, VerseSheetRange } from '@bible-strong/ai-contract/verse-sheet'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator } from 'react-native'
import Sheet from '~common/ModalSheet'
import { SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box, { FadingBox, HStack, TouchableBox } from '~common/ui/Box'
import Button from '~common/ui/Button'
import { FeatherIcon } from '~common/ui/Icon'
import SheetWell from '~common/ui/SheetWell'
import Text from '~common/ui/Text'
import { transliterationTextStyle } from '~common/ui/textTypography'
import { usePremiumVisible } from '~features/premium/premiumVisibility'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import useLanguage from '~helpers/useLanguage'
import { useTheme } from '~themes/ThemeProvider'
import { requestAssistantConversation } from './assistantLaunch'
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
      header={<SheetHeader title={t('verseSheet.title')} subTitle={request?.reference} />}
    >
      <SheetScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 40 }}>
        {loading && !error ? (
          toWrite && draft ? (
            <DraftContent draft={draft} />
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
            sheet={result.sheet}
            onOpenWord={keyword =>
              navigate({
                pathname: '/strong',
                params: {
                  identityKind: keyword.kind,
                  identityCode: keyword.code,
                  book: String(keyword.code.startsWith('G') ? 40 : 1),
                  reference: keyword.code,
                },
              })
            }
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

/** The blocks Strobi has written so far, each coming in as it starts, while the rest follows. */
function DraftContent({ draft }: { draft: VerseSheetDraft }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const blocks = [
    { key: 'essential', title: t('verseSheet.essential'), text: draft.essential },
    { key: 'context', title: t('verseSheet.context'), text: draft.context },
    { key: 'reflection', title: t('verseSheet.reflection'), text: draft.reflection },
  ]
  return (
    <Box accessibilityLiveRegion="polite">
      {blocks.map(block =>
        block.text ? (
          <FadingBox
            key={block.key}
            keyProp={block.key}
            direction="top"
            skipEntering={false}
            className="mt-4"
          >
            <Text className="text-grey mx-1 mb-2 text-[13px]">{block.title}</Text>
            <SheetWell className="px-4 py-3">
              <Text className="text-[16px] leading-[24px]">{block.text}</Text>
            </SheetWell>
          </FadingBox>
        ) : null
      )}
      <HStack className="mt-5 items-center justify-center gap-2">
        <StrobiAvatar animation="thinking" size={28} settleAfterMs={0} />
        <ActivityIndicator color={theme.colors.grey} />
      </HStack>
    </Box>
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

/** The sheet itself: each block under its section title, in a well of the sheet's glass. */
function SheetContent({
  sheet,
  onOpenWord,
  onAsk,
}: {
  sheet: VerseSheet
  onOpenWord: (keyword: VerseSheet['keywords'][number]) => void
  onAsk: (question?: string) => void
}) {
  const { t } = useTranslation()
  const section = (title: string, body: React.ReactNode) => (
    <Box className="mt-4">
      <Text className="text-grey mx-1 mb-2 text-[13px]">{title}</Text>
      {body}
    </Box>
  )
  const paragraph = (text: string) => (
    <SheetWell className="px-4 py-3">
      <Text selectable className="text-[16px] leading-[24px]">
        {text}
      </Text>
    </SheetWell>
  )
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
      {section(t('verseSheet.essential'), paragraph(sheet.essential))}
      {section(t('verseSheet.context'), paragraph(sheet.context))}
      {sheet.keywords.length > 0 &&
        section(
          t('verseSheet.keywords'),
          <SheetWell>
            {sheet.keywords.map((keyword, index) => (
              <TouchableBox
                key={keyword.code}
                accessibilityRole="button"
                onPress={() => onOpenWord(keyword)}
                className={`ml-4 py-3 pr-4 ${index ? 'border-separator border-t-[0.5px]' : ''}`}
              >
                <HStack className="flex-wrap items-baseline">
                  <Text className="mr-2 text-[16px] font-semibold">{keyword.word}</Text>
                  <Text className="mr-2 text-[17px]">{keyword.original}</Text>
                  {keyword.transliteration ? (
                    <Text className="text-grey mr-2 text-[14px]" style={transliterationTextStyle}>
                      {keyword.transliteration}
                    </Text>
                  ) : null}
                  <Text className="text-link text-[12px] font-semibold">{keyword.code}</Text>
                </HStack>
                <Text className="mt-1 text-[15px] leading-[22px]">{keyword.note}</Text>
              </TouchableBox>
            ))}
          </SheetWell>
        )}
      {sheet.reflection ? section(t('verseSheet.reflection'), paragraph(sheet.reflection)) : null}
      <Text className="text-grey mx-1 mt-3 text-[12px]">{t('verseSheet.disclaimer')}</Text>
      <Box
        className="mt-5 gap-2"
        accessibilityRole="list"
        accessibilityLabel={t('verseSheet.follow')}
      >
        <Text className="text-grey mx-1 text-[13px]">{t('verseSheet.follow')}</Text>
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
