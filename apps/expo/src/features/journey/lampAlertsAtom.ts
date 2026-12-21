import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'

/** Whether the lamp may send its notifications, on this device: on unless the reader stops them. */
export const lampAlertsAtom = atomWithAsyncStorage<boolean>('journeyLampAlerts', true)
