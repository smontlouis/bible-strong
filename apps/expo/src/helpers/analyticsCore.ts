/**
 * The app's product analytics (ADR-0123): one typed catalog of events, sent to PostHog by a
 * transport per platform (`analytics.ts`, `analytics.web.ts`). No free text ever leaves: not a
 * question to Strobi, a note, a search or a comment; only identifiers, counts and choices.
 */

type Value = string | number | boolean
type Params<T extends Record<string, Value | undefined>> = T

/**
 * Where the paywall opened from: the `door` of the link (`assistant_limit`, `strobi_settings`…),
 * or its `from` (`verse-sheet`, `chapter-intro`, `strobi-notice`), or `other`.
 */
export type PaywallSource = string

/**
 * Where Strobi opened from: `launcher`, or the kind of page whose door opened it (`passage`,
 * `meditation`, `experience`…), with `_follow_up` when the door also asked a question.
 */
export type AssistantSource = string

export type AnalyticsEvents = {
  /** Once a day and per device: the base of the retention. */
  app_opened: Params<{ surface: string }>
  /** A route reached, once a day per route and per device. */
  $screen: Params<{ $screen_name: string; path: string }>
  logged_in: Params<{ method?: string }>
  signed_up: Params<{ method?: string }>

  onboarding_step: Params<{
    surface: string
    flow: string
    step: string
    action?: string
  }>

  /** A stretch of Bible audio heard without a stop: the minutes per recording, so per publisher. */
  bible_audio_listened: Params<{
    recording: string
    engine: 'recorded' | 'speech'
    version: string
    book: number
    chapter: number
    seconds: number
    /** The chapter goes on after a pause: a chapter heard counts where this is false. */
    resumed: boolean
    end: 'pause' | 'chapter' | 'end' | 'stop' | 'switch' | 'error' | 'checkpoint'
    music: boolean
    speed?: number
  }>
  /**
   * A visit of a chapter on the Bible page (ADR-0128): the chapter's words, the share covered and
   * the active seconds over the visits of the last 7 days, and whether it became read. Never the
   * book, chapter, version or text: the measures fix the reading thresholds.
   */
  chapter_reading_measured: Params<{
    words: number
    coverage: number
    seconds: number
    visit_seconds: number
    visits: number
    read: boolean
  }>
  bible_audio_recording_chosen: Params<{ recording: string; version: string }>
  background_music_listened: Params<{ music: string; seconds: number; with_voice: boolean }>

  assistant_opened: Params<{ source: AssistantSource }>
  assistant_question_sent: Params<{
    context: string
    turn: number
    pinned: boolean
    retry: boolean
    length: number
  }>
  assistant_answer_received: Params<{ context: string; turn: number; ms: number }>
  assistant_answer_failed: Params<{ context: string; turn: number; reason: string }>
  /** The limit card shown: the questions of the day spent, or free questions paused. */
  assistant_limit_reached: Params<{ kind: string; offers_premium: boolean }>
  assistant_consent_answered: Params<{ accepted: boolean }>
  assistant_feedback_given: Params<{ kind: 'answer' | 'general'; rating?: string; reason?: string }>
  assistant_trial: Params<{ step: 'started' | 'asked' | 'given_up' }>
  /**
   * A visitor in front of Strobi: its page shown (`shown`), a way in tapped (`started`, with the
   * `method`), an account entered from there (`done`, with the provider and `new_account`).
   */
  assistant_sign_in: Params<{
    step: 'shown' | 'started' | 'done'
    method?: string
    new_account?: boolean
  }>
  /** « Ce qu'en dit Strobi » on verses, or a chapter's introduction, as the reader finds it. */
  strobi_sheet_opened: Params<{ kind: 'verse' | 'chapter'; state: 'ready' | 'written' | 'locked' }>
  book_intro_opened: Params<{ book: number }>
  strobi_experience_started: Params<{ experience: string }>

  paywall_viewed: Params<{ source: PaywallSource; channel: string }>
  /** The Premium page left without Premium: no purchase, nothing restored. */
  paywall_dismissed: Params<{ source: PaywallSource; channel: string }>
  /** The reader switched to the other plan. */
  paywall_plan_selected: Params<{ plan: string; channel: string; source: PaywallSource }>
  premium_purchase_started: Params<{ plan: string; channel: string; source: PaywallSource }>
  /** `reason` is `purchased`, or `pending` when the store or the browser settles it later. */
  premium_purchased: Params<{
    plan: string
    channel: string
    source: PaywallSource
    reason: string
    trial: boolean
  }>
  premium_purchase_failed: Params<{
    plan: string
    channel: string
    source: PaywallSource
    reason: string
    trial?: boolean
  }>
  premium_restored: Params<{ active: boolean; channel: string }>

  meditation_opened: Params<{ format: string; kind: string }>
  /** Where the reader stopped: `seen` of `total` cards, the prayer opened, « Aller plus loin ». */
  meditation_closed: Params<{
    format: string
    kind: string
    seen: number
    total: number
    completed: boolean
    prayed?: boolean
    deeper?: boolean
    seconds: number
  }>
  /** A story of « Bible Strong Kids » opened: its id and its series', never a title. */
  kids_story_opened: Params<{ story: string; series: string; again: boolean }>
  /** Where the reader stopped; `completed` once the page of the question is reached. */
  kids_story_closed: Params<{
    story: string
    series: string
    seen: number
    total: number
    completed: boolean
    again: boolean
    /** Read lying open like a book, in landscape, when it closed. */
    book: boolean
    seconds: number
  }>
  /** A story told aloud, once per opening. */
  kids_story_listened: Params<{ story: string; series: string }>
  /** A voice that did not come: no network, the limit of the day, or something else. */
  kids_listening_failed: Params<{ story: string; language: string; reason: string }>
  /** Someone met in a story, and their card opened. */
  kids_person_opened: Params<{ person: string }>
  /** Pictures asked for offline: a series, or `all`. */
  kids_pictures_kept: Params<{ series: string }>
  /**
   * A section of a commentary asked for in the reader's language: read, or why not (`offline`,
   * `limit` of the day, `other`). The work and the languages, never the passage or the text.
   */
  commentary_translated: Params<{
    commentary: string
    from: string
    to: string
    seconds: number
    failure?: string
  }>
  reading_reminder_changed: Params<{ enabled: boolean; allowed?: boolean }>
  reading_reminder_opened: Params<Record<string, never>>

  note_created: Params<{ count: number }>
  plan_started: Params<Record<string, never>>
  plan_reading_completed: Params<Record<string, never>>
  study_tab_view: Params<{ tab_type: string }>
  workspace_drawer_view: Params<{ screen_name: string }>
  feature_tip_seen: Params<{ tip: string }>
  app_rating_answered: Params<{ answer: string }>
}

export type AnalyticsEvent = keyof AnalyticsEvents
export type AnalyticsParameters = Record<string, Value>

export type AnalyticsTransport = {
  event: (name: string, parameters: AnalyticsParameters) => void | Promise<void>
  identify: (userId: string | null, traits?: AnalyticsParameters) => void | Promise<void>
  /** Properties of the person, set without an event (Premium, language). */
  setPerson?: (traits: AnalyticsParameters) => void | Promise<void>
}

/**
 * One device in ten is followed (the free PostHog plan, 2026-12-02): every event carries the
 * rate, so that a total is the sum divided by it. The share is drawn once per installation.
 */
export const ANALYTICS_SAMPLE_RATE = 0.1

/** Whether an installation is in the followed share: a stable draw from its id. */
export const isInAnalyticsSample = (installId: string, rate: number) => {
  if (rate >= 1) return true
  if (rate <= 0) return false
  // FNV-1a: the same id always lands on the same side, whatever the platform.
  let hash = 0x811c9dc5
  for (let index = 0; index < installId.length; index++) {
    hash ^= installId.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0) / 0x100000000 < rate
}

/**
 * The funnel to Premium, sent from every device with `sample_rate` 1 (2026-12-05): it is joined
 * with RevenueCat's own events, which are never sampled. Every other event stays in the sample.
 */
export const FULL_SAMPLE_EVENTS = [
  'assistant_opened',
  'assistant_question_sent',
  'assistant_answer_received',
  'assistant_answer_failed',
  'assistant_limit_reached',
  'assistant_consent_answered',
  'assistant_trial',
  'assistant_sign_in',
  'assistant_feedback_given',
  'strobi_sheet_opened',
  'strobi_experience_started',
  'book_intro_opened',
  'paywall_viewed',
  'paywall_dismissed',
  'paywall_plan_selected',
  'premium_purchase_started',
  'premium_purchased',
  'premium_purchase_failed',
  'premium_restored',
] as const satisfies readonly AnalyticsEvent[]

export const isFullSampleEvent = (name: string) =>
  (FULL_SAMPLE_EVENTS as readonly string[]).includes(name)

export const createInstallId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`

const clean = (parameters: Record<string, Value | undefined>): AnalyticsParameters =>
  Object.fromEntries(
    Object.entries(parameters).filter((entry): entry is [string, Value] => entry[1] !== undefined)
  )

// Serialize identity changes and events, including while the SDK loads.
// Tracking failures must never interrupt navigation or authentication.
// With `sampled`, a device out of the sample sends only the events of FULL_SAMPLE_EVENTS: its
// identity is kept until the first of them starts the SDK, then replayed, and it never sets
// properties of the person.
export const createAnalyticsClient = (
  load: () => Promise<AnalyticsTransport | null>,
  enabled: () => boolean,
  reportError: () => void,
  sampled?: () => boolean
) => {
  let pending = Promise.resolve()
  const enqueue = (operation: (transport: AnalyticsTransport) => void | Promise<void>) => {
    if (!enabled()) return Promise.resolve()
    pending = pending
      .then(async () => {
        const transport = await load()
        if (transport) await operation(transport)
      })
      .catch(reportError)
    return pending
  }
  // Checked after `enabled`, so that a disabled build never draws.
  const inSample = () => !sampled || sampled()
  // Whether a funnel event started the SDK in this launch on a device out of the sample.
  let started = false
  // The identity of a device out of the sample, until a funnel event starts the SDK.
  let deferred:
    | { userId: string | null; traits: AnalyticsParameters; signedOut: boolean }
    | undefined
  return {
    event: (name: string, parameters: Record<string, Value | undefined> = {}) => {
      if (!enabled()) return Promise.resolve()
      const full = !!sampled && isFullSampleEvent(name)
      if (!full && !inSample()) return Promise.resolve()
      if (full) started = true
      const identity = full ? deferred : undefined
      if (full) deferred = undefined
      const properties = full ? { ...clean(parameters), sample_rate: 1 } : clean(parameters)
      return enqueue(async transport => {
        if (identity?.signedOut && identity.userId) await transport.identify(null, {})
        if (identity) await transport.identify(identity.userId, identity.traits)
        await transport.event(name, properties)
      })
    },
    identify: (userId: string | null, traits: Record<string, Value | undefined> = {}) => {
      if (!enabled()) return Promise.resolve()
      if (!started && !inSample()) {
        deferred = {
          userId,
          traits: clean(traits),
          signedOut: !userId || !!deferred?.signedOut,
        }
        return Promise.resolve()
      }
      return enqueue(transport => transport.identify(userId, clean(traits)))
    },
    setPerson: (traits: Record<string, Value | undefined>) =>
      enabled() && inSample()
        ? enqueue(transport => transport.setPerson?.(clean(traits)))
        : Promise.resolve(),
  }
}

// Route templates exclude account IDs, search strings and user-authored titles.
export const analyticsRoute = (segments: readonly string[]) => {
  const parts = segments.filter(segment => !segment.startsWith('('))
  return { path: `/${parts.join('/')}`, name: parts.at(-1) || 'index' }
}

const day = (now: number) => new Date(now).toDateString()

/** Where a gate keeps its day across launches: the device's storage. */
export type GateStore = { get: () => string | undefined | null; set: (value: string) => void }

/**
 * Lets a key through once a day: a route seen ten times today is one screen view, and the app
 * opened ten times one `app_opened`. Kept in the device's storage when given one, so that a
 * relaunch does not count a key again.
 */
export const createDailyGate = (now: () => number = Date.now, store?: GateStore) => {
  let state: { day: string; keys: string[] } | undefined
  const load = () => {
    if (state) return state
    try {
      const saved = JSON.parse(store?.get() || 'null')
      if (saved && typeof saved.day === 'string' && Array.isArray(saved.keys)) state = saved
    } catch {
      // A broken value starts the day again.
    }
    state ??= { day: '', keys: [] }
    return state
  }
  return (key: string) => {
    const current = load()
    const today = day(now())
    if (current.day !== today) {
      current.day = today
      current.keys = []
    }
    if (current.keys.includes(key)) return false
    current.keys.push(key)
    try {
      store?.set(JSON.stringify(current))
    } catch {
      // Without storage the gate holds for this launch only.
    }
    return true
  }
}
