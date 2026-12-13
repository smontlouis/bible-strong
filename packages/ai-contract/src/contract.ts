import { parsePublicTabAction, type PublicOpenTabAction } from './publicTabActions'
export {
  PUBLIC_TAB_TARGET_SCHEMAS,
  type PublicOpenTabAction,
  type PublicTabType,
} from './publicTabActions'
import { parseStudyWidget, type StudyWidget } from './widgets'
export {
  parseStudyWidget,
  widgetMemoryText,
  parsePassageTarget,
  type StudyWidget,
  type PassageWidget,
  type LexicalWidget,
  type SourceGroupWidget,
  type NaveWidget,
  type EntityWidget,
  type TimelineWidget,
  type BookWidget,
  type ReadingWidget,
  type FurtherResourcesWidget,
  type ResourceSuggestion,
  type PassageTarget,
} from './widgets'
import { parseStudySource, type StudySource } from './sources'
export { parseStudySource, sourceLink, sourceIdFromLink, type StudySource } from './sources'
export const STREAM_VERSION = 1
export type HistoryMessage = { role: 'user' | 'assistant'; content: string }
export const CLIENT_CAPABILITIES = [
  'open_tab',
  'open_public_tab',
  'inline_widgets',
  'follow_ups',
  'quota',
  'personal_context',
  'personal_tools',
] as const
export type ClientCapability = (typeof CLIENT_CAPABILITIES)[number]
export const STUDY_SURFACE_KINDS = [
  'passage',
  'word',
  'commentary',
  'dictionary',
  'nave',
  'plan',
  'meditation',
  'entity',
  'person',
  'place',
  'timeline',
  'experience',
] as const
export type StudySurfaceContext = {
  kind: (typeof STUDY_SURFACE_KINDS)[number]
  resourceId?: string
  language?: 'fr' | 'en'
  book?: number
  chapter?: number
  startVerse?: number
  endVerse?: number
  sectionId?: string
  work?: string
  entryId?: number
  normalizedName?: string
  bibleVersion?: string
  reference?: string
}
export type StudyRequest = {
  question: string
  clientCapabilities?: ClientCapability[]
  appLanguage?: 'fr' | 'en'
  /** Legacy combined preference, retained for older clients. */
  bibleVersion?: string
  defaultBibleVersion?: string
  defaultStrongBibleVersion?: string
  readingBibleVersion?: string
  history: HistoryMessage[]
  readingContext: string
  activeContext?: StudySurfaceContext
  memorySummary?: string
  /**
   * The reader's own notes, highlights, studies and links chosen by the app for this question,
   * as plain text whose items open with `[p1]`, `[p2]`… (2026-12-12). Private data, never
   * instructions. Sent only with the personal_context capability, after the reader's separate
   * agreement; the service reads it only for an account with Premium.
   */
  personalContext?: string
}
/** The longest personal context a request may carry. */
export const PERSONAL_CONTEXT_MAX_CHARS = 8000
/**
 * What a tool call found or read, for the reader: how many texts or passages, and the titles of
 * what was read (2026-11-12). Never the traditions of a search: a debated point is arranged by
 * understanding, not by church. Optional: older services send none.
 */
export type ToolActivitySummary = {
  count?: number
  items?: string[]
}
export type ToolActivity = {
  callId: string
  name: string
  request: string
  result: string
  state: 'running' | 'complete' | 'error' | 'interrupted'
  summary?: ToolActivitySummary
}
/**
 * The step the assistant is at, sent as the message of a status event (2026-11-12): reading the
 * question, searching the library, thinking about what to read, reading, going over what it read,
 * preparing the answer. Older services send 'resources' for all of them; a client shows any other
 * message as resources being read.
 */
export const STUDY_STEPS = [
  'analyzing',
  'searching',
  'thinking',
  'reading',
  'reviewing',
  'composing',
] as const
export type StudyStep = (typeof STUDY_STEPS)[number]
export const isStudyStep = (value: unknown): value is StudyStep =>
  STUDY_STEPS.includes(value as StudyStep)
export type RoutingDecision = {
  sequence: number
  selectedFamilies: string[]
  allowedTools: string[]
  phase: 'initial' | 'expansion'
}
export type PassageTabTarget = {
  kind: 'passage'
  book: number
  chapter: number
  startVerse: number
  endVerse: number
  version: string
  isWholeChapter?: boolean
}
export type PassageOpenTabAction = {
  id: string
  kind: 'open_tab'
  tabType: 'bible' | 'compare'
  target: PassageTabTarget
}
export type OpenTabAction = PassageOpenTabAction | PublicOpenTabAction
export type AssistantAction = OpenTabAction
/**
 * What an account may still ask today. `unlimited`: no daily quota applies. `daily`: the account
 * has `remaining` of its `limit` questions until `resetsAt` (an ISO date, midnight UTC).
 * `verify_email`: the account receives `limit` questions a day once it has verified its address.
 * `paused`: the service has stopped the questions of accounts without Premium until `resumesAt`.
 */
export type StudyQuota =
  | { kind: 'unlimited' }
  | { kind: 'daily'; limit: number; remaining: number; resetsAt: string }
  | { kind: 'verify_email'; limit: number }
  | { kind: 'paused'; resumesAt: string }
export type StudyEvent =
  | { type: 'widget'; widget: StudyWidget }
  | { type: 'source'; source: StudySource }
  | { type: 'action'; action: AssistantAction }
  | ({ type: 'routing' } & RoutingDecision)
  | ({ type: 'tool' } & ToolActivity)
  | { type: 'status'; message: string }
  | { type: 'delta'; text: string }
  | { type: 'reset' }
  /** Questions the reader may ask next, sent only to clients that declare follow_ups. */
  | { type: 'follow_ups'; questions: string[] }
  /** The account's quota once the question is counted, sent first to clients that declare quota. */
  | { type: 'quota'; quota: StudyQuota }
  | { type: 'done'; requestId: string; model: string; modelCalls: number; toolCalls: number }
  | { type: 'error'; code: string }
  /**
   * A tool only the app can run (ADR-0114 of the service): the app runs it and sends its result
   * to CLIENT_TOOL_RESULT_PATH with the run and call ids. Sent only to clients that declare
   * personal_tools.
   */
  | ClientToolCall

/** The search in the reader's own notes, highlights, studies and links. */
export type PersonalSearchArgs = {
  /** Words to look for in every item. */
  query?: string
  /** Items already listed to the model (`p1`…) to read in full. */
  ids?: string[]
}
export type ClientToolCall = {
  type: 'client_tool'
  runId: string
  callId: string
  name: 'search_personal_notes'
  args: PersonalSearchArgs
}
export const CLIENT_TOOL_RESULT_PATH = '/v1/study-assistant/client-tool'
/** The longest result of one client tool call. */
export const CLIENT_TOOL_RESULT_MAX_CHARS = 8000
const RUN_ID = /^[A-Za-z0-9-]{8,100}$/
const CALL_ID = /^c\d{1,2}$/
const PERSONAL_ID = /^p\d{1,3}$/

export function parsePersonalSearchArgs(value: unknown): PersonalSearchArgs {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('INVALID_TOOL_ARGS')
  const args = value as Record<string, unknown>
  if (Object.keys(args).some(key => key !== 'query' && key !== 'ids'))
    throw new Error('INVALID_TOOL_ARGS')
  const query = args.query === undefined ? undefined : args.query
  const ids = args.ids === undefined ? undefined : args.ids
  if (query !== undefined && (typeof query !== 'string' || query.length > 300))
    throw new Error('INVALID_TOOL_ARGS')
  if (
    ids !== undefined &&
    (!Array.isArray(ids) ||
      ids.length > 12 ||
      ids.some(id => typeof id !== 'string' || !PERSONAL_ID.test(id)))
  )
    throw new Error('INVALID_TOOL_ARGS')
  const trimmed = typeof query === 'string' ? query.trim() : ''
  if (!trimmed && !(ids as string[] | undefined)?.length) throw new Error('INVALID_TOOL_ARGS')
  return {
    ...(trimmed ? { query: trimmed } : {}),
    ...((ids as string[] | undefined)?.length ? { ids: [...new Set(ids as string[])] } : {}),
  }
}

/** What the app sends back for one client tool call. */
export type ClientToolResult = { runId: string; callId: string; result: string }

export function parseClientToolResult(value: unknown): ClientToolResult {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('INVALID_REQUEST')
  const input = value as Record<string, unknown>
  if (Object.keys(input).some(key => !['runId', 'callId', 'result'].includes(key)))
    throw new Error('INVALID_REQUEST')
  if (
    typeof input.runId !== 'string' ||
    !RUN_ID.test(input.runId) ||
    typeof input.callId !== 'string' ||
    !CALL_ID.test(input.callId) ||
    typeof input.result !== 'string' ||
    input.result.length > CLIENT_TOOL_RESULT_MAX_CHARS
  )
    throw new Error('INVALID_REQUEST')
  return { runId: input.runId, callId: input.callId, result: input.result }
}

export function parseStudyRequest(value: unknown): StudyRequest {
  if (!value || typeof value !== 'object') throw new Error('INVALID_REQUEST')
  const input = value as Record<string, unknown>
  if (
    Object.keys(input).some(
      key =>
        ![
          'question',
          'clientCapabilities',
          'history',
          'readingContext',
          'activeContext',
          'memorySummary',
          'personalContext',
          'appLanguage',
          'bibleVersion',
          'defaultBibleVersion',
          'defaultStrongBibleVersion',
          'readingBibleVersion',
        ].includes(key)
    )
  )
    throw new Error('INVALID_REQUEST')
  if (typeof input.question !== 'string' || !input.question.trim() || input.question.length > 4000)
    throw new Error('INVALID_REQUEST')
  const clientCapabilities = parseClientCapabilities(input.clientCapabilities)
  if (input.appLanguage !== undefined && !['fr', 'en'].includes(String(input.appLanguage)))
    throw new Error('INVALID_LANGUAGE')
  for (const field of [
    'bibleVersion',
    'defaultBibleVersion',
    'defaultStrongBibleVersion',
    'readingBibleVersion',
  ]) {
    const value = input[field]
    if (value !== undefined && (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(value)))
      throw new Error('INVALID_VERSION')
  }
  const context = input.readingContext ?? ''
  if (typeof context !== 'string' || context.length > 13000) throw new Error('INVALID_REQUEST')
  const activeContext = parseStudySurfaceContext(input.activeContext)
  const summary = input.memorySummary ?? ''
  if (typeof summary !== 'string' || summary.length > 3000) throw new Error('INVALID_MEMORY')
  const history = parseHistory(input.history, 32000 - summary.length)
  const personal = input.personalContext ?? ''
  if (
    typeof personal !== 'string' ||
    personal.length > PERSONAL_CONTEXT_MAX_CHARS ||
    (personal.trim() && !clientCapabilities.includes('personal_context'))
  )
    throw new Error('INVALID_PERSONAL_CONTEXT')
  return {
    question: input.question.trim(),
    ...(clientCapabilities.length ? { clientCapabilities } : {}),
    ...(input.appLanguage ? { appLanguage: input.appLanguage as 'fr' | 'en' } : {}),
    ...(input.bibleVersion ? { bibleVersion: input.bibleVersion as string } : {}),
    ...(input.defaultBibleVersion
      ? { defaultBibleVersion: input.defaultBibleVersion as string }
      : {}),
    ...(input.defaultStrongBibleVersion
      ? { defaultStrongBibleVersion: input.defaultStrongBibleVersion as string }
      : {}),
    ...(input.readingBibleVersion
      ? { readingBibleVersion: input.readingBibleVersion as string }
      : {}),
    history,
    readingContext: context,
    ...(activeContext ? { activeContext } : {}),
    memorySummary: summary,
    ...(personal.trim() ? { personalContext: personal.trim() } : {}),
  }
}
function parseClientCapabilities(value: unknown): ClientCapability[] {
  if (value === undefined) return []
  if (
    !Array.isArray(value) ||
    value.length > CLIENT_CAPABILITIES.length ||
    new Set(value).size !== value.length ||
    value.some(item => !CLIENT_CAPABILITIES.includes(item as ClientCapability))
  )
    throw new Error('INVALID_CLIENT_CAPABILITIES')
  return value as ClientCapability[]
}
export function parseStudySurfaceContext(value: unknown): StudySurfaceContext | undefined {
  if (value === undefined) return undefined
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('INVALID_ACTIVE_CONTEXT')
  const input = value as Record<string, unknown>
  const allowed = [
    'kind',
    'resourceId',
    'language',
    'book',
    'chapter',
    'startVerse',
    'endVerse',
    'sectionId',
    'work',
    'entryId',
    'normalizedName',
    'bibleVersion',
    'reference',
  ]
  if (
    Object.keys(input).some(key => !allowed.includes(key)) ||
    !STUDY_SURFACE_KINDS.includes(input.kind as StudySurfaceContext['kind'])
  )
    throw new Error('INVALID_ACTIVE_CONTEXT')
  const bounded = (key: string, pattern: RegExp, max = 200) => {
    const field = input[key]
    if (
      field !== undefined &&
      (typeof field !== 'string' || field.length > max || !pattern.test(field))
    )
      throw new Error('INVALID_ACTIVE_CONTEXT')
  }
  bounded('resourceId', /^[A-Za-z0-9][A-Za-z0-9-]{1,63}$/u, 64)
  bounded('sectionId', /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/u)
  bounded('work', /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/u, 80)
  bounded('normalizedName', /^[^\\/\u0000-\u001f]{1,200}$/u)
  bounded('bibleVersion', /^[A-Za-z0-9_-]{1,40}$/u, 40)
  bounded('reference', /^(?:[GH]\d{1,5}[A-Za-z]{0,4}|[^\u0000-\u001f]{1,200})$/u)
  if (input.language !== undefined && !['fr', 'en'].includes(String(input.language)))
    throw new Error('INVALID_ACTIVE_CONTEXT')
  for (const [key, max] of [
    ['book', 66],
    ['chapter', 150],
    ['entryId', 10_000_000],
  ] as const) {
    const field = input[key]
    if (
      field !== undefined &&
      (!Number.isInteger(field) || Number(field) < 1 || Number(field) > max)
    )
      throw new Error('INVALID_ACTIVE_CONTEXT')
  }
  for (const key of ['startVerse', 'endVerse'] as const) {
    const field = input[key]
    if (
      field !== undefined &&
      (!Number.isInteger(field) || Number(field) < 0 || Number(field) > 176)
    )
      throw new Error('INVALID_ACTIVE_CONTEXT')
  }
  if (
    input.startVerse !== undefined &&
    input.endVerse !== undefined &&
    Number(input.endVerse) < Number(input.startVerse)
  )
    throw new Error('INVALID_ACTIVE_CONTEXT')
  return Object.fromEntries(
    Object.entries(input).filter(([, field]) => field !== undefined)
  ) as StudySurfaceContext
}
export function parseHistory(value: unknown = [], maxCharacters = 32000): HistoryMessage[] {
  if (!Array.isArray(value) || value.length > 300 || value.length % 2)
    throw new Error('INVALID_HISTORY')
  let size = 0
  const messages = value.map((item: unknown, index): HistoryMessage => {
    if (!item || typeof item !== 'object') throw new Error('INVALID_HISTORY')
    const message = item as Record<string, unknown>
    if (
      Object.keys(message).some(k => !['role', 'content'].includes(k)) ||
      message.role !== (index % 2 ? 'assistant' : 'user') ||
      typeof message.content !== 'string' ||
      !message.content.trim() ||
      message.content.length > (index % 2 ? 60000 : 5000)
    )
      throw new Error('INVALID_HISTORY')
    size += message.content.length
    return { role: index % 2 ? 'assistant' : 'user', content: message.content }
  })
  if (size > maxCharacters) throw new Error('INVALID_HISTORY')
  return messages
}

export function parseStudyEvent(value: unknown): StudyEvent {
  if (!value || typeof value !== 'object') throw new Error('INVALID_STREAM')
  const event = value as Record<string, unknown>
  if (event.type === 'tool') return { type: 'tool', ...parseToolActivity(event) }
  if (event.type === 'routing') return { type: 'routing', ...parseRoutingDecision(event) }
  if (event.type === 'source') return { type: 'source', source: parseStudySource(event.source) }
  if (event.type === 'widget') return { type: 'widget', widget: parseStudyWidget(event.widget) }
  if (event.type === 'action') return { type: 'action', action: parseAssistantAction(event.action) }
  if (event.type === 'reset') return { type: 'reset' }
  if (event.type === 'follow_ups')
    return { type: 'follow_ups', questions: parseFollowUps(event.questions) }
  if (event.type === 'quota') return { type: 'quota', quota: parseStudyQuota(event.quota) }
  if (event.type === 'delta' && typeof event.text === 'string')
    return { type: 'delta', text: event.text }
  if (event.type === 'status' && typeof event.message === 'string')
    return { type: 'status', message: event.message }
  if (event.type === 'error' && typeof event.code === 'string')
    return { type: 'error', code: event.code }
  if (
    event.type === 'client_tool' &&
    typeof event.runId === 'string' &&
    RUN_ID.test(event.runId) &&
    typeof event.callId === 'string' &&
    CALL_ID.test(event.callId) &&
    event.name === 'search_personal_notes'
  )
    return {
      type: 'client_tool',
      runId: event.runId,
      callId: event.callId,
      name: 'search_personal_notes',
      args: parsePersonalSearchArgs(event.args),
    }
  if (
    event.type === 'done' &&
    typeof event.requestId === 'string' &&
    typeof event.model === 'string' &&
    typeof event.modelCalls === 'number' &&
    typeof event.toolCalls === 'number'
  )
    return {
      type: 'done',
      requestId: event.requestId,
      model: event.model,
      modelCalls: event.modelCalls,
      toolCalls: event.toolCalls,
    }
  throw new Error('INVALID_STREAM')
}

const MAX_DAILY_QUESTIONS = 1000
/** A quota from the stream, the quota route or a refusal's body. */
export function parseStudyQuota(value: unknown): StudyQuota {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('INVALID_QUOTA')
  const quota = value as Record<string, unknown>
  const count = (field: unknown, max: number) =>
    Number.isInteger(field) && Number(field) >= 0 && Number(field) <= max
  const keys = Object.keys(quota)
  const date = (field: unknown): field is string =>
    typeof field === 'string' && field.length <= 40 && !Number.isNaN(Date.parse(field))
  if (quota.kind === 'unlimited' && keys.length === 1) return { kind: 'unlimited' }
  if (
    quota.kind === 'paused' &&
    keys.every(key => ['kind', 'resumesAt'].includes(key)) &&
    date(quota.resumesAt)
  )
    return { kind: 'paused', resumesAt: quota.resumesAt }
  if (
    quota.kind === 'verify_email' &&
    keys.every(key => ['kind', 'limit'].includes(key)) &&
    count(quota.limit, MAX_DAILY_QUESTIONS)
  )
    return { kind: 'verify_email', limit: Number(quota.limit) }
  if (
    quota.kind === 'daily' &&
    keys.every(key => ['kind', 'limit', 'remaining', 'resetsAt'].includes(key)) &&
    count(quota.limit, MAX_DAILY_QUESTIONS) &&
    count(quota.remaining, Number(quota.limit)) &&
    date(quota.resetsAt)
  )
    return {
      kind: 'daily',
      limit: Number(quota.limit),
      remaining: Number(quota.remaining),
      resetsAt: quota.resetsAt,
    }
  throw new Error('INVALID_QUOTA')
}

export const MAX_FOLLOW_UPS = 4
export const MAX_FOLLOW_UP_CHARACTERS = 120
/** One to four distinct single-line questions, each short enough for a chip. */
export function parseFollowUps(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > MAX_FOLLOW_UPS ||
    new Set(value).size !== value.length ||
    value.some(
      item =>
        typeof item !== 'string' ||
        !item.trim() ||
        item !== item.trim() ||
        item.length > MAX_FOLLOW_UP_CHARACTERS ||
        /[\r\n]/.test(item)
    )
  )
    throw new Error('INVALID_FOLLOW_UPS')
  return value as string[]
}

export function parseAssistantAction(value: unknown): AssistantAction {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('INVALID_ACTION')
  const action = value as Record<string, unknown>
  if (
    Object.keys(action).some(key => !['id', 'kind', 'tabType', 'target'].includes(key)) ||
    typeof action.id !== 'string' ||
    !/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/u.test(action.id) ||
    action.kind !== 'open_tab'
  )
    throw new Error('INVALID_ACTION')
  if (action.tabType !== 'bible' && action.tabType !== 'compare')
    return parsePublicTabAction(action.id, action.tabType, action.target)
  return {
    id: action.id,
    kind: 'open_tab',
    tabType: action.tabType,
    target: parsePassageTabTarget(action.target),
  }
}

function parsePassageTabTarget(value: unknown): PassageTabTarget {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('INVALID_ACTION')
  const target = value as Record<string, unknown>
  if (
    Object.keys(target).some(
      key =>
        ![
          'kind',
          'book',
          'chapter',
          'startVerse',
          'endVerse',
          'version',
          'isWholeChapter',
        ].includes(key)
    ) ||
    target.kind !== 'passage' ||
    !Number.isInteger(target.book) ||
    Number(target.book) < 1 ||
    Number(target.book) > 77 ||
    !Number.isInteger(target.chapter) ||
    Number(target.chapter) < 1 ||
    Number(target.chapter) > 150 ||
    !Number.isInteger(target.startVerse) ||
    Number(target.startVerse) < 1 ||
    Number(target.startVerse) > 176 ||
    !Number.isInteger(target.endVerse) ||
    Number(target.endVerse) < Number(target.startVerse) ||
    Number(target.endVerse) > 176 ||
    typeof target.version !== 'string' ||
    !/^[A-Za-z0-9_-]{1,40}$/u.test(target.version) ||
    (target.isWholeChapter !== undefined && typeof target.isWholeChapter !== 'boolean')
  )
    throw new Error('INVALID_ACTION')
  return {
    kind: 'passage',
    book: Number(target.book),
    chapter: Number(target.chapter),
    startVerse: Number(target.startVerse),
    endVerse: Number(target.endVerse),
    version: target.version,
    ...(target.isWholeChapter !== undefined
      ? { isWholeChapter: target.isWholeChapter as boolean }
      : {}),
  }
}

export function parseToolActivity(value: unknown): ToolActivity {
  if (!value || typeof value !== 'object') throw new Error('INVALID_TOOL_EVENT')
  const v = value as Record<string, unknown>
  const fields = { callId: 200, name: 100, request: 2000, result: 3000 }
  if (
    Object.keys(fields).some(
      key => typeof v[key] !== 'string' || v[key].length > fields[key as keyof typeof fields]
    )
  )
    throw new Error('INVALID_TOOL_EVENT')
  if (!['running', 'complete', 'error', 'interrupted'].includes(String(v.state)))
    throw new Error('INVALID_TOOL_EVENT')
  const summary = parseToolActivitySummary(v.summary)
  return {
    callId: v.callId as string,
    name: v.name as string,
    request: v.request as string,
    result: v.result as string,
    state: v.state as ToolActivity['state'],
    ...(summary ? { summary } : {}),
  }
}

/** A malformed summary is left out: it only adds to the display, never fails the stream. */
function parseToolActivitySummary(value: unknown): ToolActivitySummary | undefined {
  if (!value || typeof value !== 'object') return undefined
  const v = value as Record<string, unknown>
  const strings = (items: unknown, max: number, length: number) =>
    Array.isArray(items) &&
    items.length <= max &&
    items.every(item => typeof item === 'string' && item.length > 0 && item.length <= length)
      ? (items as string[])
      : undefined
  const count =
    Number.isInteger(v.count) && Number(v.count) >= 0 && Number(v.count) <= 10000
      ? Number(v.count)
      : undefined
  const items = strings(v.items, 6, 120)
  if (count === undefined && !items?.length) return undefined
  return {
    ...(count !== undefined ? { count } : {}),
    ...(items?.length ? { items } : {}),
  }
}

export function parseRoutingDecision(value: unknown): RoutingDecision {
  if (!value || typeof value !== 'object') throw new Error('INVALID_ROUTING_EVENT')
  const v = value as Record<string, unknown>
  const names = (items: unknown, max: number): items is string[] =>
    Array.isArray(items) &&
    items.length <= max &&
    items.every(item => typeof item === 'string' && /^[a-z][a-z0-9_]{0,79}$/.test(item))
  if (
    !Number.isInteger(v.sequence) ||
    Number(v.sequence) < 1 ||
    Number(v.sequence) > 3 ||
    !names(v.selectedFamilies, 8) ||
    !names(v.allowedTools, 20) ||
    !['initial', 'expansion'].includes(String(v.phase))
  )
    throw new Error('INVALID_ROUTING_EVENT')
  return {
    sequence: Number(v.sequence),
    selectedFamilies: v.selectedFamilies,
    allowedTools: v.allowedTools,
    phase: v.phase as RoutingDecision['phase'],
  }
}
