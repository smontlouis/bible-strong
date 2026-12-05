import { Platform } from 'react-native'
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
import { storage } from './storage'

const INSTALL_ID_KEY = 'analytics.installId'
const IDENTIFIED_KEY = 'analytics.identified'

const debug = process.env.EXPO_PUBLIC_ANALYTICS_DEBUG === 'true'
const token = process.env.EXPO_PUBLIC_POSTHOG_KEY
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com'

const installId = () => {
  let id = storage.getString(INSTALL_ID_KEY)
  if (!id) {
    id = createInstallId()
    storage.set(INSTALL_ID_KEY, id)
  }
  return id
}

// The debug flag follows every device, so that a test sees its events at once.
const sampleRate = debug ? 1 : ANALYTICS_SAMPLE_RATE
// Without a key, or in a development build, nothing is sent, not even the funnel.
const enabled = () => !!token && (debug || !__DEV__)
const sampled = () => isInAnalyticsSample(installId(), sampleRate)

let transportPromise: Promise<AnalyticsTransport | null> | undefined
const load = () => {
  transportPromise ??= (async () => {
    const { PostHog } = await import('posthog-react-native')
    const posthog = new PostHog(token!, {
      host,
      persistence: 'file',
      captureAppLifecycleEvents: false,
      enableSessionReplay: false,
      preloadFeatureFlags: false,
      disableRemoteConfig: true,
      disableSurveys: true,
      personProfiles: 'identified_only',
      flushAt: 20,
      flushInterval: 30000,
    })
    await posthog.ready()
    await posthog.register({
      sample_rate: sampleRate,
      surface: Platform.OS,
      ...(debug ? { debug: true } : {}),
    })
    return {
      event: (name, parameters) => posthog.capture(name, parameters),
      identify: (userId, traits) => {
        if (userId) {
          storage.set(IDENTIFIED_KEY, userId)
          // Without traits, an account already identified sends nothing again.
          posthog.identify(userId, Object.keys(traits ?? {}).length ? traits : undefined)
          return
        }
        // A guest starts each session signed out: only a real sign-out forgets the person.
        if (!storage.getString(IDENTIFIED_KEY)) return
        storage.remove(IDENTIFIED_KEY)
        posthog.reset()
        void posthog.register({
          sample_rate: sampleRate,
          surface: Platform.OS,
          ...(debug ? { debug: true } : {}),
        })
      },
      setPerson: traits => posthog.capture('$set', { $set: traits }),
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
 * Google Analytics for Firebase keeps the audience on every device, unsampled: its own automatic
 * collection (active users, sessions, first opens), screen views and the account id. The detailed
 * events go to PostHog only (ADR-0123).
 */
const firebase = createAnalyticsClient(
  async () => {
    const sdk = await import('@react-native-firebase/analytics')
    const analytics = sdk.getAnalytics()
    return {
      event: (_name, parameters) => sdk.logScreenView(analytics, parameters),
      identify: userId => sdk.setUserId(analytics, userId),
    }
  },
  () => !__DEV__,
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
  get: () => storage.getString(key),
  set: (value: string) => storage.set(key, value),
})

const screenGate = createDailyGate(Date.now, gateStore('analytics.screens'))
export const trackAnalyticsScreen = (segments: readonly string[]) => {
  const { name, path } = analyticsRoute(segments)
  const audience = firebase.event('screen_view', { screen_name: name, screen_class: name })
  if (!screenGate(path)) return audience
  return Promise.all([audience, client.event('$screen', { $screen_name: name, path })]).then(
    () => undefined
  )
}

const openGate = createDailyGate(Date.now, gateStore('analytics.opened'))
const personGate = createDailyGate(Date.now, gateStore('analytics.person'))
/** Once a day per device, when the app comes to the front. */
export const trackAppOpened = () =>
  openGate('app') ? client.event('app_opened', { surface: Platform.OS }) : Promise.resolve()
