// Sends one transactional mail through Brevo's API. The key is the function secret below
// (`firebase functions:secrets:set BREVO_API_KEY`).

import type { Mail } from './layout'

export const BREVO_SECRET = 'BREVO_API_KEY'

/** The studio's address, which readers already write to; lestudio316.com is authenticated in Brevo. */
export const MAIL_SENDER = { name: 'Stéphane – Bible Strong', email: 'stephane@lestudio316.com' }

export class MailRejected extends Error {}

export async function sendMail({
  to,
  mail,
  tags,
}: {
  to: { email: string; name?: string }
  mail: Mail
  tags: string[]
}): Promise<string | undefined> {
  const key = process.env[BREVO_SECRET]
  if (!key) throw new Error(`${BREVO_SECRET} is not set`)
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: MAIL_SENDER,
      replyTo: MAIL_SENDER,
      to: [to],
      subject: mail.subject,
      htmlContent: mail.html,
      textContent: mail.text,
      tags,
    }),
    signal: AbortSignal.timeout(15_000),
  })
  if (response.ok) {
    const body = (await response.json().catch(() => ({}))) as { messageId?: string }
    return body.messageId
  }
  const detail = (await response.text().catch(() => '')).slice(0, 300)
  // A refused address or content will not pass on a retry; the rest may.
  if (response.status === 400) throw new MailRejected(`Brevo refused the mail: ${detail}`)
  throw new Error(`Brevo answered ${response.status} ${detail}`.trim())
}
