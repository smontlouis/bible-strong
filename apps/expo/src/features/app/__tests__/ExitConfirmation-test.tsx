import { act, create } from 'react-test-renderer'

import ExitConfirmation, { EXIT_CONFIRMATION_MS } from '../ExitConfirmation'
import { toast } from '~helpers/toast'

let pressBack: () => boolean
const mockCanGoBack = jest.fn(() => false)

jest.mock('expo-router', () => ({ useRouter: () => ({ canGoBack: mockCanGoBack }) }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('~helpers/toast', () => ({ toast: jest.fn() }))
jest.mock('~helpers/hardwareBackPress', () => ({
  subscribeToHardwareBackPress: (handler: () => boolean) => {
    pressBack = handler
    return () => {}
  },
}))

describe('ExitConfirmation', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()
    mockCanGoBack.mockReturnValue(false)
    act(() => {
      create(<ExitConfirmation />)
    })
  })
  afterEach(() => jest.useRealTimers())

  it('holds the first press and lets a second one in time leave', () => {
    expect(pressBack()).toBe(true)
    expect(toast).toHaveBeenCalledWith('common.pressBackAgainToExit', expect.anything())
    jest.advanceTimersByTime(EXIT_CONFIRMATION_MS - 1)
    expect(pressBack()).toBe(false)
    expect(toast).toHaveBeenCalledTimes(1)
  })

  it('asks again once the message is gone', () => {
    pressBack()
    jest.advanceTimersByTime(EXIT_CONFIRMATION_MS)
    expect(pressBack()).toBe(true)
    expect(toast).toHaveBeenCalledTimes(2)
  })

  it('leaves to the router what it can close', () => {
    mockCanGoBack.mockReturnValue(true)
    expect(pressBack()).toBe(false)
    expect(toast).not.toHaveBeenCalled()
  })
})
