import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { RESENT_NOTICE_MS, useVerificationEmail } from '../useVerificationEmail'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const mockSend = jest.fn()
jest.mock('~helpers/FireAuth', () => ({
  __esModule: true,
  default: { sendEmailVerification: () => mockSend() },
}))
jest.mock('~helpers/useLogin', () => ({
  __esModule: true,
  default: () => ({ user: { email: 'reader@example.test' } }),
}))

describe('sending the verification mail again', () => {
  let email!: ReturnType<typeof useVerificationEmail>
  let renderer!: ReactTestRenderer
  const Probe = () => {
    email = useVerificationEmail()
    return null
  }
  beforeEach(() => {
    jest.useFakeTimers()
    act(() => {
      renderer = create(<Probe />)
    })
  })
  afterEach(() => {
    act(() => renderer.unmount())
    jest.useRealTimers()
  })

  it('says that the mail left, then offers to send another', async () => {
    mockSend.mockResolvedValue(true)
    expect(email.address).toBe('reader@example.test')
    await act(() => email.resend())
    expect(email.state).toBe('sent')
    act(() => jest.advanceTimersByTime(RESENT_NOTICE_MS))
    expect(email.state).toBe('idle')
  })

  it('never says so when the mail did not leave', async () => {
    mockSend.mockResolvedValue(false)
    await act(() => email.resend())
    expect(email.state).toBe('idle')
  })
})
