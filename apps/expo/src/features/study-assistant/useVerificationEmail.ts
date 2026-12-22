import { useEffect, useState } from 'react'
import FireAuth from '~helpers/FireAuth'
import useLogin from '~helpers/useLogin'

/** How long the card says that the mail has left, before it offers to send another. */
export const RESENT_NOTICE_MS = 30_000

/**
 * The verification mail, for the card that waits for it: the address it goes to, where a typing
 * mistake shows, and whether another one has just been sent.
 */
export function useVerificationEmail() {
  const { user } = useLogin()
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  useEffect(() => {
    if (state !== 'sent') return
    const timer = setTimeout(() => setState('idle'), RESENT_NOTICE_MS)
    return () => clearTimeout(timer)
  }, [state])
  const resend = async () => {
    setState('sending')
    const sent = await FireAuth.sendEmailVerification().catch(() => false)
    setState(sent ? 'sent' : 'idle')
  }
  return { address: user.email, state, resend }
}
