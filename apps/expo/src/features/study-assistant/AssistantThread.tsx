import { createContext, use, useEffect, useRef, useState } from 'react'
import { View, type FlatList, type LayoutRectangle, type ViewProps } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { ThreadPrimitive } from '@assistant-ui/react-native'
import { useTranslation } from 'react-i18next'
import { useKeyboardState } from '~common/KeyboardAwareScrollView'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { floatingShadow, radii } from '~common/ui/surfaces'
import AssistantLimitCard from './AssistantLimitCard'
import { asksEmailVerification, freeQuestionsPaused, questionsSpent } from './assistantQuota'
import { useAssistantQuota } from './useAssistantQuota'
import { ComposerInsetContext, useAssistantSheet } from './assistantSheetContext'
import type { ReadingContext } from './conversations'
import ErrorState from './ErrorState'
import FollowUpQuestions from './FollowUpQuestions'
import { AssistantMessage, UserMessage } from './MessageRenderer'
import ThreadStrobi from './ThreadStrobi'
import { requestComposerFocus } from './composerFocus'
import { experienceOf } from '~features/strobi-experiences/experienceContext'
import {
  ExperienceOpening,
  ExperienceReplies,
} from '~features/strobi-experiences/ExperienceOpening'

/** Starting points offered on an empty conversation, chosen from what the reader has open. */
const shortcutsFor = (context: ReadingContext | null) =>
  context && ['plan', 'meditation', 'entity', 'person', 'place', 'timeline'].includes(context.kind)
    ? ['editorialExplain', 'editorialReferences', 'editorialReflect']
    : context?.kind === 'word'
      ? ['word', 'usage']
      : context?.kind === 'commentary'
        ? ['commentaryExplain', 'commentaryDistinguish']
        : context?.kind === 'dictionary'
          ? ['articleExplain', 'articleReferences']
          : context?.kind === 'nave'
            ? ['topicExplain', 'topicPassages']
            : context
              ? ['explain', 'context', 'question']
              : ['start', 'theme']

function ThreadStatus() {
  const { t } = useTranslation()
  const { session } = useAssistantSheet()
  const { current, busy, ready, error, retrying, storageError, context, followUps } = session
  const quota = useAssistantQuota()
  const verification = asksEmailVerification(error, quota)
  const paused = freeQuestionsPaused(error, quota)
  // Nothing can be asked: the card that says why stands in the composer's place, not here.
  const composerDocked = (verification || questionsSpent(quota)) && !busy
  // A conversation opened on Strobi's question waits for the reader's answer, nothing else.
  const opening = session.pinnedContext?.opening
  return (
    <Box>
      <ThreadStrobi />
      {composerDocked ? null : paused && !busy ? (
        <AssistantLimitCard paused />
      ) : error === 'assistant.limit' && !retrying ? (
        <AssistantLimitCard />
      ) : (
        // A refusal for the address says nothing more once the address is verified.
        (!!error || retrying) &&
        error !== 'assistant.verifyEmail' &&
        error !== 'assistant.freePaused' && (
          <ErrorState
            retrying={retrying}
            title={t(
              error === 'assistant.limit'
                ? 'assistant.errors.limitTitle'
                : error === 'assistant.signIn'
                  ? 'assistant.errors.signInTitle'
                  : 'assistant.errors.title'
            )}
            detail={t(error === 'assistant.limit' ? 'assistant.errors.limitDetail' : error)}
            onRetry={session.retry}
          />
        )
      )}
      {storageError && (
        <ErrorState
          title={t('assistant.errors.storageTitle')}
          detail={t('assistant.modal.storageError')}
        />
      )}
      {!!session.pinnedContext &&
        !!experienceOf(session.pinnedContext) &&
        !current.messages.length &&
        session.consent.status === 'granted' &&
        !composerDocked && (
          // An experience's answers, under Strobi's opening: none is sent before the reader picks.
          <ExperienceReplies
            key={current.id}
            context={session.pinnedContext}
            disabled={busy || !ready}
            onAnswer={session.answerOpening}
            onCompose={requestComposerFocus}
          />
        )}
      {!!followUps.length && !error && !composerDocked && (
        <FollowUpQuestions questions={followUps} disabled={busy || !ready} />
      )}
      {!!session.resumable && !busy && !opening && (
        // A new conversation offers to go back to the last one, before the starting points.
        <TouchableBox
          accessibilityRole="button"
          onPress={() => session.threadList.onSwitchToThread(session.resumable!.id)}
          className="bg-light-grey mt-2 flex-row items-center gap-2 rounded-[12px] px-4 py-3"
        >
          <FeatherIcon name="corner-up-left" size={15} color="primary" />
          <Text className="flex-1 text-[15px]" numberOfLines={2}>
            {session.resumable.title
              ? t('assistant.modal.resume', { title: session.resumable.title })
              : t('assistant.modal.resumeUntitled')}
          </Text>
        </TouchableBox>
      )}
      {!current.messages.length &&
        !opening &&
        session.consent.status === 'granted' &&
        !composerDocked && (
          <Box className="mt-2 gap-2">
            {shortcutsFor(context).map(key => (
              <ThreadPrimitive.Suggestion
                key={key}
                prompt={t(`assistant.modal.prompt.${key}`)}
                send
                disabled={busy || !ready}
                className="bg-light-grey flex-row items-center gap-2 rounded-[12px] px-4 py-3"
              >
                <Text className="text-link">›</Text>
                <Text className="flex-1 text-[15px]">{t(`assistant.modal.action.${key}`)}</Text>
              </ThreadPrimitive.Suggestion>
            ))}
          </Box>
        )}
    </Box>
  )
}

/**
 * A conversation opened on a question (a verse meditation's): Strobi's question stands at its
 * top, where the welcome would be, and stays there above the reader's answers.
 */
function Opening({ question }: { question: string }) {
  const { t } = useTranslation()
  return (
    <Box className="pb-5 pt-6">
      <Text className="text-grey text-[12px] font-semibold uppercase tracking-[1px]">
        {t('assistant.modal.openingFrom')}
      </Text>
      <Text className="mt-2 text-[20px] font-semibold leading-[28px]">{question}</Text>
    </Box>
  )
}

function Welcome() {
  const { t } = useTranslation()
  const { session } = useAssistantSheet()
  const opening = session.pinnedContext?.opening
  if (session.pinnedContext && experienceOf(session.pinnedContext))
    return <ExperienceOpening context={session.pinnedContext} />
  if (opening) return <Opening question={opening} />
  return (
    <Box className="pb-4 pt-8">
      <Text className="text-[24px] font-bold">{t('assistant.modal.welcome')}</Text>
      <Text className="text-grey mt-2 text-[15px]">
        {t(session.context ? 'assistant.modal.contextIntro' : 'assistant.modal.intro')}
      </Text>
      <Text className="text-grey mt-3 text-[13px]">{t('assistant.betaNote')}</Text>
    </Box>
  )
}

/** Space kept above the question the page settles on. */
const ANCHOR_MARGIN = 12
/** How much of Strobi's row must show above the composer for it to stay in its place. */
const STROBI_PEEK = 36
/** How much of the answer must lie below the screen before the way down is offered. */
const JUMP_THRESHOLD = 80
/** Opening a conversation: its last question is held in place while the cards above load. */
const SETTLE_MS = 1500

/**
 * Where the reader left each conversation, kept while the app runs: reopening one that has not
 * changed since comes back to that place rather than to its last question (2026-11-12).
 */
const readPositions = new Map<string, { offset: number; last?: string }>()

type Anchor = {
  /** The question the page settles on. */
  question: string
  /** A conversation reopened unchanged settles where the reader left it instead. */
  offset?: number
  /** A question just asked: room is kept under its answer so it can reach the top. */
  run: boolean
  pending: boolean
  animated: boolean
  settleUntil: number
  /**
   * Once risen, the question stays at the top while its short answer is written: the end of
   * the page shrinks (the progress line goes) before the room under it grows back.
   */
  holdFrom?: number
}

type CellLayout = Pick<LayoutRectangle, 'y' | 'height'>

/** Lets each cell of the list say where it sits in the conversation, by message id. */
const CellLayoutContext = createContext<{ current: (id: string, layout: CellLayout) => void }>({
  current: () => {},
})

function MeasuredCell({
  cellKey,
  item: _item,
  onLayout,
  ...props
}: ViewProps & { cellKey: string; index: number; item: unknown }) {
  const report = use(CellLayoutContext)
  return (
    <View
      {...props}
      onLayout={event => {
        onLayout?.(event)
        report.current(cellKey, event.nativeEvent.layout)
      }}
    />
  )
}

/**
 * The conversation reads from the top (2026-11-08): a question just asked rises to the top of
 * the page and its answer is written below it, without the page following the text. The
 * reader scrolls at their own pace; a button takes them to the end. Opening a conversation
 * shows its last question at the top, not the end of its last answer.
 */
export default function AssistantThread() {
  const { t } = useTranslation()
  const { session } = useAssistantSheet()
  const { current, busy, error } = session
  const composer = use(ComposerInsetContext)
  // The composer rides the keyboard without resizing the list: the list makes room itself.
  const keyboardHeight = useKeyboardState(state => (state.isVisible ? state.height : 0))
  const paddingBottom = composer.height + keyboardHeight + 12
  const list = useRef<FlatList>(null)
  const metrics = useRef({ viewport: 0, content: 0, scrollY: 0, status: 0 })
  const cells = useRef(new Map<string, CellLayout>())
  const anchor = useRef<Anchor | null>(null)
  const seen = useRef<{ conversation: string; question?: string; last?: string } | null>(null)
  const reserveRef = useRef(0)
  const [reserve, setReserve] = useState(0)
  const [jumpVisible, setJumpVisible] = useState(false)
  // Strobi's place, at the end of the conversation, is below the screen: it shows over the
  // composer instead, and a tap on it goes down there (2026-11-14).
  const [strobiBelow, setStrobiBelow] = useState(false)
  // A reader at the end stays there when the keyboard (or a longer input) pushes it up.
  // Unknown until the first scroll or layout: the composer measuring itself on opening is not a
  // keyboard pushing a reader at the end.
  const atEnd = useRef(false)
  const stickUntil = useRef(0)
  const previousPadding = useRef(paddingBottom)
  const cellLayout = useRef((_id: string, _layout: CellLayout) => {})
  const messages = current.messages
  let questionIndex = messages.length - 1
  while (questionIndex >= 0 && messages[questionIndex].role !== 'user') questionIndex--
  const questionId = questionIndex >= 0 ? messages[questionIndex].id : undefined
  const lastId = messages.at(-1)?.id

  // A scroll sent to a list already unmounted (a reload with the page open) crashed React
  // Native once in `dispatchCommand`: nothing is sent once the page is gone.
  const mounted = useRef(true)
  useEffect(
    () => () => {
      mounted.current = false
    },
    []
  )
  const scrollTo = (params: { offset: number; animated: boolean }) => {
    if (mounted.current) list.current?.scrollToOffset(params)
  }
  /** Where the conversation itself ends, the room kept under it left out. */
  const contentEnd = () => {
    const last = lastId ? cells.current.get(lastId) : undefined
    return last ? last.y + last.height + metrics.current.status + paddingBottom : undefined
  }
  const updateReserve = () => {
    const target = anchor.current
    const question = target?.run ? cells.current.get(target.question) : undefined
    const end = contentEnd()
    const { viewport } = metrics.current
    let next = 0
    if (target?.run) {
      if (!question || end === undefined || !viewport) return
      next = Math.max(0, question.y - ANCHOR_MARGIN + viewport - end)
    }
    if (Math.abs(next - reserveRef.current) < 1) return
    reserveRef.current = next
    setReserve(next)
  }
  const tryAnchor = () => {
    const target = anchor.current
    // An opened conversation is settled for a moment only, whatever happens later.
    if (target?.pending && !target.run && Date.now() > target.settleUntil) target.pending = false
    const { viewport, content, scrollY } = metrics.current
    if (!target || (!target.pending && target.holdFrom === undefined) || !viewport || !content)
      return
    const max = Math.max(0, content - viewport)
    if (target.offset !== undefined) {
      if (target.pending) scrollTo({ offset: Math.min(target.offset, max), animated: false })
      return
    }
    const question = cells.current.get(target.question)
    if (!question) {
      // A long conversation has not laid its last question out yet: the end brings it in.
      if (!target.run) scrollTo({ offset: max, animated: false })
      return
    }
    const offset = Math.max(0, question.y - ANCHOR_MARGIN)
    // A question just asked waits for the room under it before it rises.
    if (target.run && max + 1 < offset) return
    if (target.pending) {
      scrollTo({ offset: Math.min(offset, max), animated: target.animated })
      if (target.run) {
        target.pending = false
        target.holdFrom = Date.now() + (target.animated ? 450 : 0)
      }
      return
    }
    // Only ever back up to the question, never down after the text.
    if (target.holdFrom !== undefined && Date.now() >= target.holdFrom && scrollY < offset - 1)
      scrollTo({ offset, animated: false })
  }
  const stickToEnd = () => {
    // A question being settled on, or held at the top, keeps its place.
    const target = anchor.current
    if (target?.pending || target?.holdFrom !== undefined) return
    if (Date.now() > stickUntil.current) return
    const end = contentEnd()
    const { viewport, content, scrollY } = metrics.current
    if (end === undefined || !viewport) return
    const offset = Math.min(end, content) - viewport
    if (offset > scrollY + 1) scrollTo({ offset, animated: true })
  }
  const updateJump = () => {
    const end = contentEnd()
    const { viewport, scrollY } = metrics.current
    const below = end !== undefined && viewport ? end - (scrollY + viewport) : 0
    atEnd.current = below <= 24
    const visible = below > JUMP_THRESHOLD
    setJumpVisible(previous => (previous === visible ? previous : visible))
    // Strobi's row opens the footer, right under the last message; the composer covers the
    // bottom of the list.
    const last = lastId ? cells.current.get(lastId) : undefined
    const hidden =
      !!last &&
      !!viewport &&
      last.y + last.height + STROBI_PEEK > scrollY + viewport - paddingBottom
    setStrobiBelow(previous => (previous === hidden ? previous : hidden))
  }
  const releaseAnchor = () => {
    if (!anchor.current) return
    if (!anchor.current.run) anchor.current.pending = false
    anchor.current.holdFrom = undefined
  }
  const refresh = () => {
    updateReserve()
    tryAnchor()
    stickToEnd()
    updateJump()
  }
  cellLayout.current = (id, layout) => {
    cells.current.set(id, { y: layout.y, height: layout.height })
    refresh()
  }

  useEffect(() => {
    const previous = seen.current
    seen.current = { conversation: current.id, question: questionId, last: lastId }
    if (
      previous?.conversation === current.id &&
      previous.question === questionId &&
      previous.last === lastId
    )
      return
    if (!questionId) {
      anchor.current = null
      refresh()
      return
    }
    // A question asked here rises with an animation; one found on opening is simply there.
    const asked = previous?.conversation === current.id && busy
    const left = previous ? undefined : readPositions.get(current.id)
    anchor.current = {
      question: questionId,
      offset: !busy && left?.last === lastId ? left?.offset : undefined,
      run: busy && messages.at(-1)?.role === 'assistant',
      pending: true,
      animated: asked,
      settleUntil: Date.now() + SETTLE_MS,
    }
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.id, questionId, lastId])
  // The composer's own changes (keyboard, longer input) move the end, not the answer.
  useEffect(() => {
    if (paddingBottom > previousPadding.current && atEnd.current)
      stickUntil.current = Date.now() + 600
    previousPadding.current = paddingBottom
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paddingBottom])

  return (
    <CellLayoutContext.Provider value={cellLayout}>
      <Box className="flex-1">
        <ThreadPrimitive.MessagesFlatList
          ref={list}
          // The page never follows the text: the reader keeps their place while it is written.
          autoScroll={false}
          scrollToBottomOnRunStart={false}
          scrollToBottomOnInitialize={false}
          scrollToBottomOnThreadSwitch={false}
          CellRendererComponent={MeasuredCell}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          scrollEventThrottle={32}
          onLayout={event => {
            metrics.current.viewport = event.nativeEvent.layout.height
            refresh()
          }}
          onContentSizeChange={(_width, height) => {
            metrics.current.content = height
            refresh()
          }}
          onScroll={event => {
            metrics.current.scrollY = event.nativeEvent.contentOffset.y
            // A place being settled on is not one the reader chose.
            if (!anchor.current?.pending)
              readPositions.set(current.id, { offset: metrics.current.scrollY, last: lastId })
            updateJump()
          }}
          // The reader took over (a drag, or a tap on the status bar): the page stays put.
          onScrollBeginDrag={releaseAnchor}
          onScrollToTop={releaseAnchor}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 12,
            // The composer already clears the home indicator within its own height.
            paddingBottom,
          }}
          ListHeaderComponent={messages.length && !session.pinnedContext?.opening ? null : Welcome}
          ListFooterComponent={
            <>
              <View
                onLayout={event => {
                  metrics.current.status = event.nativeEvent.layout.height
                  refresh()
                }}
              >
                <ThreadStatus />
              </View>
              {/* Room under a short answer, so its question can sit at the top of the page. */}
              <View style={{ height: reserve }} />
            </>
          }
        >
          {({ message }) =>
            message.role === 'user' ? (
              <UserMessage />
            ) : (
              <AssistantMessage
                busy={busy}
                error={error}
                lastMessageId={lastId}
                conversation={current}
              />
            )
          }
        </ThreadPrimitive.MessagesFlatList>
        {busy && strobiBelow ? (
          <Animated.View
            entering={FadeIn.duration(150)}
            exiting={FadeOut.duration(150)}
            pointerEvents="box-none"
            className="absolute left-0 right-0 items-center px-[20px]"
            style={{ bottom: paddingBottom - 2 }}
          >
            <TouchableBox
              accessibilityRole="button"
              accessibilityLabel={t('assistant.modal.toEnd')}
              onPress={() => {
                const end = contentEnd()
                if (end === undefined) return
                scrollTo({
                  offset: Math.max(0, end - metrics.current.viewport),
                  animated: true,
                })
              }}
              className="max-w-full"
            >
              <ThreadStrobi floating />
            </TouchableBox>
          </Animated.View>
        ) : (
          jumpVisible && (
            <Animated.View
              entering={FadeIn.duration(150)}
              exiting={FadeOut.duration(150)}
              pointerEvents="box-none"
              className="absolute left-0 right-0 items-center"
              style={{ bottom: paddingBottom - 2 }}
            >
              <TouchableBox
                accessibilityRole="button"
                accessibilityLabel={t('assistant.modal.toEnd')}
                onPress={() => {
                  const end = contentEnd()
                  if (end === undefined) return
                  scrollTo({
                    offset: Math.max(0, end - metrics.current.viewport),
                    animated: true,
                  })
                }}
                className="bg-surface-raised h-[36px] w-[36px] items-center justify-center"
                style={{ borderRadius: radii.pill, ...floatingShadow }}
              >
                <FeatherIcon name="arrow-down" size={18} />
              </TouchableBox>
            </Animated.View>
          )
        )}
      </Box>
    </CellLayoutContext.Provider>
  )
}
