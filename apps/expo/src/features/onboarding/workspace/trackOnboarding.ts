import { Platform } from 'react-native'
import { IS_DESKTOP } from '~desktop/isDesktopBuild'
import { trackAnalyticsEvent } from '~helpers/analytics'

/**
 * One step of an onboarding (the app's scenes and set-up, the Web's story and tour), reached or left: where readers
 * stop tells which step to rework.
 */
export const trackOnboarding = ({
  flow,
  step,
  action,
}: {
  flow: 'story' | 'tour' | 'invite' | 'abel' | 'setup'
  step: string
  action?: string
}) =>
  void trackAnalyticsEvent('onboarding_step', {
    surface: Platform.OS !== 'web' ? Platform.OS : IS_DESKTOP ? 'desktop' : 'web',
    flow,
    step,
    ...(action ? { action } : {}),
  })
