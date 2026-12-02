/* global jest */
// The app's analytics in tests: no SDK, no storage, nothing sent (`src/helpers/analytics.ts`).
const resolved = () => jest.fn(() => Promise.resolve())

module.exports = {
  identifyAnalyticsUser: resolved(),
  setAnalyticsPerson: resolved(),
  trackAnalyticsEvent: resolved(),
  trackAnalyticsScreen: resolved(),
  trackAppOpened: resolved(),
}
