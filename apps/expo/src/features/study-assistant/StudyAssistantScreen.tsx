import { useEffect, useEffectEvent, useState } from 'react'
import { Platform, StyleSheet } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useAtomValue, useSetAtom } from 'jotai'
import { useRouter } from 'expo-router'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AssistantRuntimeProvider, ThreadListPrimitive } from '@assistant-ui/react-native'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { MenuView } from '~common/ui/MenuView'
import Text from '~common/ui/Text'
import ModalRouteFrame from '~navigation/ModalRouteFrame'
import AssistantComposer from './AssistantComposer'
import AssistantConsentCard from './AssistantConsentCard'
import AssistantFeedbackSheet from './AssistantFeedbackSheet'
import AssistantGuestScreen from './AssistantGuestScreen'
import { useAssistantAccessible } from './assistantConfig'
import useLogin from '~helpers/useLogin'
import AssistantHistory from './AssistantHistory'
import AssistantLimitCard from './AssistantLimitCard'
import { asksEmailVerification, questionsSpent } from './assistantQuota'
import {
  AssistantSheetContext,
  ComposerInsetContext,
  assistantPageAtom,
  useAssistantSheet,
} from './assistantSheetContext'
import AssistantThread from './AssistantThread'
import AssistantVerifyEmailCard from './AssistantVerifyEmailCard'
import BetaChip from './BetaChip'
import SourceExcerptSheet from './SourceExcerptSheet'
import { useStrobiBubble } from './strobiBubble'
import { feedbackDraftAtom } from './useAssistantFeedback'
import { useAssistantQuota } from './useAssistantQuota'

/**
 * The page shows, or is closed (a page it opened above it leaves it in place): the session resumes
 * the conversation left less than five minutes ago, or starts a new one.
 */
function OpeningTracker() {
  const { session } = useAssistantSheet()
  const opened = useEffectEvent(() => session.markOpened())
  const closed = useEffectEvent(() => session.markClosed())
  useEffect(() => {
    opened()
    return () => closed()
  }, [])
  return null
}

function PageHeader() {
  const { t } = useTranslation()
  const { session, historyOpen, setHistoryOpen, close, navigate } = useAssistantSheet()
  const { current, busy } = session
  const insets = useSafeAreaInsets()
  const bubble = useStrobiBubble()
  const setFeedbackDraft = useSetAtom(feedbackDraftAtom)
  return (
    <HStack
      className="border-separator bg-reverse z-10 min-h-[50px] items-center pl-3 pr-2"
      style={{
        borderBottomWidth: StyleSheet.hairlineWidth,
        // iOS: room for the sheet's grabber. Android: a page under the status bar.
        paddingTop: Platform.OS === 'android' ? insets.top : 12,
        paddingBottom: 2,
      }}
    >
      {historyOpen ? (
        <TouchableBox
          accessibilityRole="button"
          accessibilityLabel={t('assistant.modal.back')}
          onPress={() => setHistoryOpen(false)}
          className="h-[44px] w-[40px] items-center justify-center"
        >
          <FeatherIcon name="arrow-left" size={20} />
        </TouchableBox>
      ) : (
        // Android opens the assistant as a page: it needs its own way back. Strobi is not here:
        // it lives in the conversation, where it shows what the assistant does (2026-11-14).
        Platform.OS === 'android' && (
          <TouchableBox
            accessibilityRole="button"
            accessibilityLabel={t('assistant.modal.close')}
            onPress={close}
            className="h-[44px] w-[40px] items-center justify-center"
          >
            <FeatherIcon name="arrow-left" size={20} />
          </TouchableBox>
        )
      )}
      {/* The title takes what it needs, so that the beta mark sits right after it. */}
      <HStack className="flex-1 items-center gap-2 pl-1">
        <Text accessibilityRole="header" className="shrink text-[16px] font-bold" numberOfLines={1}>
          {historyOpen
            ? t('assistant.modal.history')
            : current.title || t('assistant.modal.newChat')}
        </Text>
        {!historyOpen && <BetaChip />}
      </HStack>
      <ThreadListPrimitive.New
        accessibilityLabel={t('assistant.new')}
        disabled={busy}
        className="h-[44px] w-[44px] items-center justify-center"
      >
        <FeatherIcon name="plus" size={21} color={busy ? 'border' : 'default'} />
      </ThreadListPrimitive.New>
      {/* The conversations' history, then Strobi's own options: its settings page, and its
          floating bubble. Only « + » stays in the header (2026-11-29). */}
      <MenuView
        accessibilityLabel={t('strobi.menu.label')}
        actions={[
          ...(historyOpen
            ? []
            : [
                {
                  id: 'history',
                  title: t('assistant.modal.history'),
                  image: 'clock' as const,
                  attributes: { disabled: busy },
                },
              ]),
          { id: 'settings', title: t('strobi.menu.settings'), image: 'gearshape' },
          {
            id: 'feedback',
            title: t('assistant.feedback.generalTitle'),
            image: 'bubble.left.and.bubble.right',
          },
          bubble.hidden
            ? { id: 'show', title: t('strobi.menu.show'), image: 'plus.circle' }
            : { id: 'hide', title: t('strobi.menu.hide'), image: 'xmark.circle' },
        ]}
        onPressAction={({ nativeEvent }) => {
          if (nativeEvent.event === 'history') setHistoryOpen(true)
          if (nativeEvent.event === 'settings')
            navigate({ pathname: '/strobi', params: { from: 'assistant' } })
          if (nativeEvent.event === 'feedback')
            setFeedbackDraft({ kind: 'general', from: 'conversation' })
          if (nativeEvent.event === 'hide') void bubble.confirmHide()
          if (nativeEvent.event === 'show') bubble.setHidden(false)
        }}
      >
        <Box className="h-[44px] w-[40px] items-center justify-center">
          <FeatherIcon name="more-horizontal" size={20} />
        </Box>
      </MenuView>
    </HStack>
  )
}

/**
 * The study assistant on iOS and Android: a full-height form sheet on iOS, a page on Android.
 * The conversation itself lives at the root (AssistantLauncher); a resource it opens is pushed
 * above this page, and closing that resource comes back to the conversation.
 */
export default function StudyAssistantScreen() {
  const router = useRouter()
  const page = useAtomValue(assistantPageAtom)
  const [composerHeight, setComposerHeight] = useState(0)
  const quota = useAssistantQuota()
  // A visitor sees Strobi too, once it is open to everyone, and is offered to sign in.
  const { isLogged } = useLogin()
  const guest = useAssistantAccessible(null) && !isLogged
  // The assistant is not offered to this account: nothing to show here.
  useEffect(() => {
    if (page || guest) return
    const timer = setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/')), 0)
    return () => clearTimeout(timer)
  }, [page, guest, router])
  if (!page) return guest ? <AssistantGuestScreen /> : null
  const { sheet, runtime } = page
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <AssistantSheetContext.Provider value={sheet}>
        <ComposerInsetContext.Provider
          value={{ height: composerHeight, setHeight: setComposerHeight }}
        >
          <OpeningTracker />
          <ModalRouteFrame>
            <Box className="bg-reverse flex-1">
              <PageHeader />
              <Box className="flex-1 overflow-hidden">
                {sheet.historyOpen ? <AssistantHistory /> : <AssistantThread />}
              </Box>
              {!sheet.historyOpen &&
                sheet.session.consent.status === 'granted' &&
                // Nothing can be asked before the address is verified, nor once today's questions
                // are spent: the card that says why takes the composer's place.
                (asksEmailVerification(sheet.session.error, quota) && !sheet.session.busy ? (
                  <Box style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
                    <AssistantVerifyEmailCard
                      limit={quota?.kind === 'verify_email' ? quota.limit : null}
                      docked
                    />
                  </Box>
                ) : questionsSpent(quota) && !sheet.session.busy ? (
                  <Box style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
                    <AssistantLimitCard paused={quota?.kind === 'paused'} docked />
                  </Box>
                ) : (
                  <KeyboardStickyView
                    style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
                  >
                    <AssistantComposer />
                  </KeyboardStickyView>
                ))}
              {/* Nothing is sent before the account agrees to share it with AI providers. */}
              {!sheet.historyOpen && sheet.session.consent.status === 'missing' && (
                <Box style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
                  <AssistantConsentCard />
                </Box>
              )}
            </Box>
          </ModalRouteFrame>
          <SourceExcerptSheet source={sheet.source} onClose={() => sheet.showSource(null)} />
          <AssistantFeedbackSheet
            place="conversation"
            onAskStrobi={() => sheet.setHistoryOpen(false)}
          />
        </ComposerInsetContext.Provider>
      </AssistantSheetContext.Provider>
    </AssistantRuntimeProvider>
  )
}
