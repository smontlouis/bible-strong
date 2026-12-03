import { useEffect, useState } from 'react'
import type { Locale } from '../../locales'

/** Records the answer (ADR-0124). Only a POST writes, so a link scanner records nothing. */
export const PREMIUM_FEEDBACK_URL = 'https://us-central1-bible-strong-app.cloudfunctions.net/premiumFeedback'

export const REASONS = ['price', 'usage', 'quality', 'trial-only', 'problem', 'other'] as const
type Reason = (typeof REASONS)[number]

const words = {
  fr: {
    eyebrow: 'Premium',
    title: 'Pourquoi avez-vous arrêté Premium\u00a0?',
    intro: 'Votre réponse nous aide à améliorer Bible Strong. Elle est lue, et elle reste entre nous.',
    reasons: {
      price: 'C’est trop cher pour moi',
      usage: 'Je n’utilise pas assez Strobi',
      quality: 'Les réponses ne m’ont pas convaincu',
      'trial-only': 'Je voulais seulement essayer',
      problem: 'Un problème technique ou de paiement',
      other: 'Une autre raison',
    } satisfies Record<Reason, string>,
    commentLabel: 'Voulez-vous en dire plus\u00a0? (facultatif)',
    send: 'Envoyer',
    sending: 'Envoi…',
    thanks: 'Merci, votre réponse est enregistrée.',
    thanksDetail: 'Bible Strong reste entièrement gratuit, et toutes vos données restent là.',
    edit: 'Modifier ma réponse',
    unsubscribeTitle: 'Ne plus recevoir ces mails',
    unsubscribeText: 'Vous ne recevrez plus de question après l’arrêt d’un abonnement.',
    unsubscribe: 'Confirmer',
    unsubscribed: 'C’est noté\u00a0: vous ne recevrez plus ces mails.',
    missing: 'Ce lien n’est plus valable.',
    failed: 'L’envoi n’a pas abouti. Réessayez dans un instant.',
    home: 'Retour à Bible Strong',
  },
  en: {
    eyebrow: 'Premium',
    title: 'Why did you stop Premium?',
    intro: 'Your answer helps us improve Bible Strong. It is read, and it stays between us.',
    reasons: {
      price: 'It is too expensive for me',
      usage: 'I don’t use Strobi enough',
      quality: 'The answers did not convince me',
      'trial-only': 'I only wanted to try it',
      problem: 'A technical or payment problem',
      other: 'Another reason',
    } satisfies Record<Reason, string>,
    commentLabel: 'Would you like to say more? (optional)',
    send: 'Send',
    sending: 'Sending…',
    thanks: 'Thank you, your answer is recorded.',
    thanksDetail: 'Bible Strong remains completely free, and all your data stays where it is.',
    edit: 'Change my answer',
    unsubscribeTitle: 'Stop receiving these emails',
    unsubscribeText: 'You will no longer get a question after stopping a subscription.',
    unsubscribe: 'Confirm',
    unsubscribed: 'Done: you will no longer receive these emails.',
    missing: 'This link is no longer valid.',
    failed: 'Sending did not go through. Try again in a moment.',
    home: 'Back to Bible Strong',
  },
} as const

type Status = 'idle' | 'sending' | 'sent' | 'unsubscribed' | 'missing' | 'failed'

const isReason = (value: string | null): value is Reason => !!value && (REASONS as readonly string[]).includes(value)

async function post(body: Record<string, unknown>) {
  let response: Response
  try {
    response = await fetch(PREMIUM_FEEDBACK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return 'failed' as const
  }
  if (response.status === 404 || response.status === 400) return 'missing' as const
  if (!response.ok) return 'failed' as const
  return (await response.json()) as { reason: Reason | null; comment: string | null; unsubscribed: boolean }
}

export default function PremiumFeedbackPage({ locale }: { locale: Locale }) {
  const t = words[locale]
  const [id, setId] = useState<string | null>(null)
  const [reason, setReason] = useState<Reason | null>(null)
  const [comment, setComment] = useState('')
  const [unsubscribeAsked, setUnsubscribeAsked] = useState(false)
  const [status, setStatus] = useState<Status>('idle')

  // The query is read in the browser: the page is the same for every reader and never cached.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const linkId = params.get('id')
    setId(linkId)
    if (!linkId) {
      setStatus('missing')
      return
    }
    const linkReason = params.get('reason')
    if (isReason(linkReason)) setReason(linkReason)
    setUnsubscribeAsked(params.get('unsubscribe') === '1')
    // Reading the question records nothing; it restores an earlier answer.
    void post({ id: linkId }).then(result => {
      if (result === 'missing') setStatus('missing')
      else if (result !== 'failed') {
        if (!isReason(linkReason) && result.reason) setReason(result.reason)
        if (result.comment) setComment(result.comment)
      }
    })
  }, [])

  const send = async () => {
    if (!id || !reason) return
    setStatus('sending')
    const result = await post({ id, reason, comment })
    setStatus(result === 'missing' ? 'missing' : result === 'failed' ? 'failed' : 'sent')
  }

  const unsubscribe = async () => {
    if (!id) return
    setStatus('sending')
    const result = await post({ id, unsubscribe: true })
    setStatus(result === 'missing' ? 'missing' : result === 'failed' ? 'failed' : 'unsubscribed')
  }

  const home = locale === 'fr' ? '/fr' : '/'

  return (
    <main className="resource-shell premium-feedback" lang={locale}>
      <div className="premium-feedback__column">
        <a className="premium-feedback__brand" href={home}>
          <img src="/email/mark.png" width={32} height={32} alt="" />
          <span>Bible Strong</span>
        </a>
        <section className="premium-feedback__card" aria-live="polite">
          <p className="premium-feedback__eyebrow">{t.eyebrow}</p>
          {status === 'missing' ? (
            <>
              <h1 className="premium-feedback__title">{t.missing}</h1>
              <a className="premium-feedback__link" href={home}>{t.home}</a>
            </>
          ) : status === 'unsubscribed' ? (
            <>
              <h1 className="premium-feedback__title">{t.unsubscribed}</h1>
              <a className="premium-feedback__link" href={home}>{t.home}</a>
            </>
          ) : unsubscribeAsked ? (
            <>
              <h1 className="premium-feedback__title">{t.unsubscribeTitle}</h1>
              <p className="premium-feedback__text">{t.unsubscribeText}</p>
              <button className="premium-feedback__button" type="button" disabled={status === 'sending'} onClick={unsubscribe}>
                {status === 'sending' ? t.sending : t.unsubscribe}
              </button>
              {status === 'failed' && <p className="premium-feedback__error">{t.failed}</p>}
            </>
          ) : status === 'sent' ? (
            <>
              <h1 className="premium-feedback__title">{t.thanks}</h1>
              <p className="premium-feedback__text">{t.thanksDetail}</p>
              <button className="premium-feedback__secondary" type="button" onClick={() => setStatus('idle')}>
                {t.edit}
              </button>
            </>
          ) : (
            <>
              <h1 className="premium-feedback__title">{t.title}</h1>
              <p className="premium-feedback__text">{t.intro}</p>
              <fieldset className="premium-feedback__reasons">
                <legend className="sr-only">{t.title}</legend>
                {REASONS.map(key => (
                  <label key={key} className="premium-feedback__reason" data-selected={reason === key}>
                    <input type="radio" name="reason" value={key} checked={reason === key} onChange={() => setReason(key)} />
                    <span>{t.reasons[key]}</span>
                  </label>
                ))}
              </fieldset>
              <label className="premium-feedback__comment">
                <span>{t.commentLabel}</span>
                <textarea value={comment} maxLength={2000} rows={4} onChange={event => setComment(event.target.value)} />
              </label>
              <button className="premium-feedback__button" type="button" disabled={!reason || status === 'sending'} onClick={send}>
                {status === 'sending' ? t.sending : t.send}
              </button>
              {status === 'failed' && <p className="premium-feedback__error">{t.failed}</p>}
            </>
          )}
        </section>
      </div>
    </main>
  )
}
