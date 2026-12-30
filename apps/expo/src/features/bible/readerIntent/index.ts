import { appLogger } from '~helpers/agentObservability'
import { applyAnnotateIntent, decodeAnnotateIntent, getAnnotateRefusal } from './annotate'
import { applyOpenIntent, decodeOpenIntent, getOpenRefusal } from './open'
import {
  applyPersonalSheetIntent,
  decodePersonalSheetIntent,
  getPersonalSheetRefusal,
} from './personalSheets'
import { applyReadingIntent, decodeReadingIntent, getReadingRefusal } from './reading'
import { applyResourceIntent, decodeResourceIntent, getResourceRefusal } from './resources'
import { applySelectIntent, decodeSelectIntent, getSelectRefusal } from './select'
import { applyStudyIntent, decodeStudyIntent } from './study'
import type { ReaderIntent, ReaderOutcome, ReaderRule } from './types'
import type { Reader, ReaderSnapshot, ReaderWorld } from './world'

export type {
  AnnotateIntent,
  OpenIntent,
  OpenOrigin,
  OpenTarget,
  PersonalSheetIntent,
  ReaderIntent,
  ReaderIntentHandler,
  ReaderIntentMessage,
  ReaderOutcome,
  ReaderPageSignal,
  ReaderPageSignalHandler,
  ReaderRule,
  ResourceIntent,
  SelectIntent,
  StudyIntent,
  StudyResource,
} from './types'
export type {
  Reader,
  ReaderNotice,
  ReaderOfflineCopy,
  ReaderPresentation,
  ReaderRoute,
  ReaderSnapshot,
  ReaderTagsSheet,
  ReaderWorld,
} from './world'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const decodeIntent = (value: unknown): ReaderIntent | undefined =>
  decodeReadingIntent(value) ??
  decodeOpenIntent(value) ??
  decodeSelectIntent(value) ??
  decodeAnnotateIntent(value) ??
  decodePersonalSheetIntent(value) ??
  decodeResourceIntent(value) ??
  decodeStudyIntent(value)

const decodeMessage = (message: unknown): { tabId: string; intent: ReaderIntent } | undefined => {
  if (!isRecord(message) || typeof message.tabId !== 'string' || !message.tabId) return undefined
  const intent = decodeIntent(message.intent)
  return intent ? { tabId: message.tabId, intent } : undefined
}

const getRefusal = (
  intent: ReaderIntent,
  context: { snapshot: ReaderSnapshot; world: ReaderWorld }
): ReaderRule | undefined => {
  switch (intent.kind) {
    case 'open':
      return getOpenRefusal(intent, context)
    case 'toggle-selected-verse':
    case 'select-verses':
    case 'clear-selected-verses':
      return getSelectRefusal(intent, context)
    case 'enter-annotation-mode':
    case 'exit-annotation-mode':
    case 'change-word-selection':
    case 'create-word-annotation':
    case 'erase-word-annotations':
    case 'select-word-annotation':
      return getAnnotateRefusal(intent, context)
    case 'open-highlight-tags':
    case 'open-annotation-tags':
    case 'open-verse-tags':
    case 'open-bookmark':
    case 'open-cross-version-annotations':
    case 'open-verse-relations':
      return getPersonalSheetRefusal(intent, context)
    case 'install-bible-version':
    case 'open-downloads':
    case 'repair-bible-database':
    case 'retry-bible-resource':
    case 'install-biblical-entities':
    case 'hide-contextual-information':
      return getResourceRefusal(intent, context)
    case 'study-verse':
    case 'open-resource':
    case 'open-verse-sheet':
    case 'open-chapter-intro':
    case 'ask-book-reflection':
      // The study shows the resources of a verse, never personal Bible data (ADR-0088).
      return undefined
    default:
      return getReadingRefusal(intent, context)
  }
}

const applyIntent = (
  intent: ReaderIntent,
  context: { reader: Reader; snapshot: ReaderSnapshot; world: ReaderWorld }
) => {
  switch (intent.kind) {
    case 'open':
      return applyOpenIntent(intent, context)
    case 'toggle-selected-verse':
    case 'select-verses':
    case 'clear-selected-verses':
      return applySelectIntent(intent, context)
    case 'enter-annotation-mode':
    case 'exit-annotation-mode':
    case 'change-word-selection':
    case 'create-word-annotation':
    case 'erase-word-annotations':
    case 'select-word-annotation':
      return applyAnnotateIntent(intent, context)
    case 'open-highlight-tags':
    case 'open-annotation-tags':
    case 'open-verse-tags':
    case 'open-bookmark':
    case 'open-cross-version-annotations':
    case 'open-verse-relations':
      return applyPersonalSheetIntent(intent, context)
    case 'install-bible-version':
    case 'open-downloads':
    case 'repair-bible-database':
    case 'retry-bible-resource':
    case 'install-biblical-entities':
    case 'hide-contextual-information':
      return applyResourceIntent(intent, context)
    case 'study-verse':
    case 'open-resource':
    case 'open-verse-sheet':
    case 'open-chapter-intro':
    case 'ask-book-reflection':
      return applyStudyIntent(intent, context)
    default:
      return applyReadingIntent(intent, context)
  }
}

const getKind = (message: unknown) =>
  isRecord(message) && isRecord(message.intent) && typeof message.intent.kind === 'string'
    ? message.intent.kind
    : undefined

/**
 * What the logs say of an intent: its kind, for an open what it opens and from where, for a verse
 * selected or words annotated the version they were touched in, for an install the version, for a
 * resource of the study the resource.
 */
const describeIntent = (intent: ReaderIntent) => {
  switch (intent.kind) {
    case 'open':
      return { kind: intent.kind, target: intent.target.kind, origin: intent.origin }
    case 'toggle-selected-verse':
    case 'select-verses':
    case 'enter-annotation-mode':
    case 'create-word-annotation':
    case 'erase-word-annotations':
    case 'install-bible-version':
      return { kind: intent.kind, version: intent.version }
    case 'open-resource':
      return { kind: intent.kind, resource: intent.resource }
    default:
      return { kind: intent.kind }
  }
}

/**
 * The only way in for what the Bible reader page asks (ADR-0098). It decodes the message once,
 * refuses an intent sent for another Tab, applies the rules before any effect, and never throws.
 */
export const handleReaderIntent = async (
  message: unknown,
  reader: Reader,
  world: ReaderWorld
): Promise<ReaderOutcome> => {
  const decoded = decodeMessage(message)
  if (!decoded) {
    appLogger.captureError(
      'webview',
      'reader_intent.rejected',
      new Error('READER_INTENT_REJECTED'),
      { kind: getKind(message) }
    )
    return { status: 'rejected' }
  }

  const { tabId, intent } = decoded
  try {
    const snapshot = reader.now()
    if (tabId !== snapshot.tabId) {
      appLogger.info('webview', 'reader_intent.stale_tab', describeIntent(intent))
      return { status: 'refused', rule: 'stale-tab' }
    }

    const rule = getRefusal(intent, { snapshot, world })
    if (rule) {
      appLogger.debug('webview', 'reader_intent.refused', { ...describeIntent(intent), rule })
      return { status: 'refused', rule }
    }

    await applyIntent(intent, { reader, snapshot, world })
    appLogger.debug('webview', 'reader_intent.done', describeIntent(intent))
    return { status: 'done' }
  } catch (error) {
    appLogger.captureError('webview', 'reader_intent.failed', error, describeIntent(intent))
    return { status: 'failed' }
  }
}
