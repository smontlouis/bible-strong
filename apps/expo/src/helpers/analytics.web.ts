import { IS_DESKTOP } from '~desktop/isDesktopBuild'
import { appLogger } from './agentObservability'
import {
  ANALYTICS_SAMPLE_RATE,
  createAnalyticsClient,
  createDailyGate,
  createInstallId,
  analyticsRoute,
  isInAnalyticsSample,
  type AnalyticsEvent,
  type AnalyticsEvents,
  type AnalyticsTransport,
} from './analyticsCore'

const INSTALL_ID_KEY = 'bs.analytics.installId'
const IDENTIFIED_KEY = 'bs.analytics.identified'

const debug = process.env.EXPO_PUBLIC_ANALYTICS_DEBUG === 'true'
const token = process.env.EXPO_PUBLIC_POSTHOG_KEY
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com'
const surface = IS_DESKTOP ? 'desktop' : 'web'
const sampleRate = debug ? 1 : ANALYTICS_SAMPLE_RATE

const local = () => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

// Without a key, in a development build or without storage, nothing is sent, not even the funnel.
const enabled = () => !!token && (debug || typeof __DEV__ === 'undefined' || !__DEV__) && !!local()

/** The browser's draw, kept in its storage; without storage, no draw. */
const sampled = () => {
  const store = local()
  if (!store) return false
  let id = store.getItem(INSTALL_ID_KEY)
  if (!id) {
    id = createInstallId()
    store.setItem(INSTALL_ID_KEY, id)
  }
  return isInAnalyticsSample(id, sampleRate)
}

let transportPromise: Promise<AnalyticsTransport | null> | undefined
const load = () => {
  transportPromise ??= (async () => {
    if (typeof window === 'undefined') return null
    const { default: posthog } = await import('posthog-js')
    posthog.init(token!, {
      api_host: host,
      // Kept in the browser's storage, never in a cookie.
      persistence: 'localStorage',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_feature_flags: true,
      person_profiles: 'identified_only',
    })
    posthog.register({ sample_rate: sampleRate, surface, ...(debug ? { debug: true } : {}) })
    return {
      event: (name, parameters) => void posthog.capture(name, parameters),
      identify: (userId, traits) => {
        const store = local()
        if (userId) {
          store?.setItem(IDENTIFIED_KEY, userId)
          posthog.identify(userId, Object.keys(traits ?? {}).length ? traits : undefined)
          return
        }
        if (!store?.getItem(IDENTIFIED_KEY)) return
        store.removeItem(IDENTIFIED_KEY)
        posthog.reset()
        posthog.register({ sample_rate: sampleRate, surface, ...(debug ? { debug: true } : {}) })
      },
      setPerson: traits => posthog.setPersonProperties(traits),
    }
  })()
  return transportPromise
}

const client = createAnalyticsClient(
  load,
  enabled,
  () => appLogger.warn('startup', 'analytics.delivery_failed'),
  sampled
)

/**
 * Google Analytics for Firebase keeps the audience, unsampled: its own automatic collection,
 * page views and the account id. The detailed events go to PostHog only (ADR-0123).
 */
let firebasePromise: Promise<AnalyticsTransport | null> | undefined
const loadFirebase = () => {
  firebasePromise ??= (async () => {
    if (typeof window === 'undefined') return null
    const sdk = await import('firebase/analytics')
    if (!(await sdk.isSupported())) return null
    const { firebaseApp } = await import('./firebaseApp.web')
    if (!firebaseApp.options.measurementId) {
      appLogger.warn('startup', 'analytics.missing_measurement_id')
      return null
    }
    const analytics = sdk.initializeAnalytics(firebaseApp, { config: { send_page_view: false } })
    return {
      event: (name, parameters) =>
        sdk.logEvent(analytics, name, { ...parameters, ...(debug ? { debug_mode: true } : {}) }),
      identify: userId => sdk.setUserId(analytics, userId),
    }
  })()
  return firebasePromise
}
const firebase = createAnalyticsClient(
  loadFirebase,
  () => debug || typeof __DEV__ === 'undefined' || !__DEV__,
  () => appLogger.warn('startup', 'analytics.delivery_failed')
)

export const identifyAnalyticsUser = (...[userId, traits]: Parameters<typeof client.identify>) =>
  Promise.all([firebase.identify(userId), client.identify(userId, traits)]).then(() => undefined)
/** Properties of the person, sent at most once a day for the same values. */
export const setAnalyticsPerson = (traits: Record<string, string | number | boolean>) =>
  personGate(JSON.stringify(traits)) ? client.setPerson(traits) : Promise.resolve()
export const trackAnalyticsEvent = <Name extends AnalyticsEvent>(
  name: Name,
  ...parameters: AnalyticsEvents[Name] extends Record<string, never> ? [] : [AnalyticsEvents[Name]]
) => client.event(name, parameters[0])

const gateStore = (key: string) => ({
  get: () => local()?.getItem(key),
  set: (value: string) => local()?.setItem(key, value),
})

const screenGate = createDailyGate(Date.now, gateStore('bs.analytics.screens'))
export const trackAnalyticsScreen = (segments: readonly string[]) => {
  const { name, path } = analyticsRoute(segments)
  const audience = firebase.event('page_view', {
    page_title: name,
    page_location: `${typeof window === 'undefined' ? '' : window.location.origin}${path}`,
    page_path: path,
  })
  if (!screenGate(path)) return audience
  return Promise.all([audience, client.event('$screen', { $screen_name: name, path })]).then(
    () => undefined
  )
}

const openGate = createDailyGate(Date.now, gateStore('bs.analytics.opened'))
const personGate = createDailyGate(Date.now, gateStore('bs.analytics.person'))
export const trackAppOpened = () =>
  openGate('app') ? client.event('app_opened', { surface }) : Promise.resolve()
