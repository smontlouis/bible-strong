import type { VerseSheet, VerseSheetRange } from '@bible-strong/ai-contract/verse-sheet'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator } from 'react-native'
import Sheet from '~common/ModalSheet'
import { SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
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
/** After this long, the reader is told a sheet being written takes a moment. */
const SLOW_MS = 3000

/**
 * Strobi's sheet of the passage in focus: the essential, the context, key words of the original
 * text and, when the passage lends itself to one, a question for personal reflection; then three
 * ways into Strobi about the same passage. A stored sheet shows at once for everyone; a missing
 * one is written for Premium, and opens the paywall for the others.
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
  useEffect(() => {
    if (request) sheet.current?.present()
  }, [request])

  const retries = useRef(0)
  const query = useQuery({
    queryKey: request ? verseSheetQueryKey(request.range, language) : ['verse-sheet', 'none'],
    queryFn: ({ signal }) => fetchVerseSheet(request!.range, language, signal),
    enabled: Boolean(request),
    retry: false,
    // A written sheet does not change; a refusal is asked again when the sheet opens again.
    staleTime: current => (current.state.data?.status === 'sheet' ? Infinity : 0),
    refetchInterval: current =>
      current.state.data?.status === 'in-progress' && retries.current++ < IN_PROGRESS_RETRIES
        ? IN_PROGRESS_RETRY_MS
        : false,
  })
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    retries.current = 0
    if (!query.isFetching) return
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [query.isFetching, request])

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

  const result: VerseSheetResult | undefined = query.data
  // A sheet not written yet is Premium's: where Premium is sold, the paywall opens at once.
  const toPaywall = result?.status === 'premium-required' && premiumVisible
  useEffect(() => {
    if (toPaywall) navigate({ pathname: '/premium', params: { from: 'verse-sheet' } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toPaywall])
  const error =
    query.error instanceof Error ? query.error.message : query.error ? 'SHEET_FAILED' : ''
  const waiting = query.isPending || result?.status === 'in-progress'

  return (
    <Sheet
      ref={sheet}
      snapPoints={[0.6, 1]}
      onDismiss={onClose}
      header={<SheetHeader title={t('verseSheet.title')} subTitle={request?.reference} />}
    >
      <SheetScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 40 }}>
        {waiting && !error ? (
          <Notice
            animation="thinking"
            title={t('verseSheet.writing')}
            text={slow ? t('verseSheet.writingSlow') : undefined}
            busy
          />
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
            action={{ label: t('verseSheet.retry'), onPress: () => void query.refetch() }}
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
        ) : result?.status === 'premium-required' ? (
          // Where Premium is not sold, the sheet says it will come; elsewhere the paywall opened.
          toPaywall ? null : (
            <Notice
              animation="idle"
              title={t('verseSheet.premiumTitle')}
              text={t('verseSheet.notYetText')}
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
  const follow = [
    { label: t('verseSheet.followLight'), question: t('verseSheet.followLightQuestion') },
    { label: t('verseSheet.followContext'), question: t('verseSheet.followContextQuestion') },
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
      {section(
        t('verseSheet.follow'),
        <SheetWell>
          {follow.map((item, index) => (
            <TouchableBox
              key={item.label}
              accessibilityRole="button"
              onPress={() => onAsk(item.question)}
              className={`ml-4 py-3 pr-4 ${index ? 'border-separator border-t-[0.5px]' : ''}`}
            >
              <HStack className="items-center justify-between">
                <Text className="text-link text-[16px]">{item.label}</Text>
                <FeatherIcon name="chevron-right" size={18} color="grey" />
              </HStack>
            </TouchableBox>
          ))}
        </SheetWell>
      )}
    </Box>
  )
}
