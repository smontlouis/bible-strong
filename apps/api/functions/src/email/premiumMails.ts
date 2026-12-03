// The two mails of a Premium subscription's life: the welcome when it starts (a trial or a paid
// period), and the question when the reader stops it.

import {
  CANCELLATION_REASONS,
  EXPERIENCE_IDS,
  REASON_LABELS,
  SIGNATURE,
  common,
  experience,
  formatDate,
  storePlace,
  type CancellationReason,
  type MailLanguage,
  type Store,
} from './copy'
import { button, cards, choice, eyebrow, heading, list, paragraph, renderMail, signature, strobiSays, title, type Mail } from './layout'

/** Where the welcome's button leads: the « Avec Strobi » conversations in the Web app. */
export const STROBI_WEB_URL = 'https://web.bible-strong.app/strobi-experiences'

const siteUrl = (language: MailLanguage, path: string) =>
  `https://bible-strong.app${language === 'fr' ? '/fr' : ''}${path}`

export type WelcomeInput = {
  language: MailLanguage
  /** End of the free trial, or null for a paid period from the start. */
  trialEndsAt: number | null
  store: Store
}

export const renderWelcome = ({ language, trialEndsAt, store }: WelcomeInput): Mail => {
  const fr = language === 'fr'
  const trial = trialEndsAt !== null
  const experiences = EXPERIENCE_IDS.map(id => ({ image: `${id}.jpg`, ...experience(language, id) }))

  const subject = fr
    ? trial
      ? 'Votre essai de Bible Strong Premium commence'
      : 'Bienvenue dans Bible Strong Premium'
    : trial
      ? 'Your Bible Strong Premium trial begins'
      : 'Welcome to Bible Strong Premium'

  const intro = fr
    ? trial
      ? `Votre essai gratuit est actif jusqu’au ${formatDate(language, trialEndsAt)}. Pendant ce temps, Strobi vous répond sans limite, sur mobile, sur le Web et sur ordinateur.`
      : 'Votre abonnement est actif. Strobi, l’assistant d’étude de Bible Strong, vous répond désormais sans limite, sur mobile, sur le Web et sur ordinateur.'
    : trial
      ? `Your free trial runs until ${formatDate(language, trialEndsAt)}. Until then, Strobi answers you without limit, on mobile, on the Web and on your computer.`
      : 'Your subscription is active. Strobi, the study assistant of Bible Strong, now answers you without limit, on mobile, on the Web and on your computer.'

  const blocks = [
    eyebrow('Premium'),
    title(fr ? (trial ? 'Bienvenue dans votre essai' : 'Bienvenue, et merci') : trial ? 'Welcome to your trial' : 'Welcome, and thank you'),
    strobiSays(
      fr ? 'Donnez-moi un passage, une question, un mot : on cherche ensemble dans les textes.' : 'Give me a passage, a question, a word: we will search the texts together.',
      'Strobi'
    ),
    paragraph(intro),
    paragraph(
      fr
        ? 'Bible Strong reste entièrement gratuit pour tous. Premium finance directement son développement.'
        : 'Bible Strong remains completely free for everyone. Premium directly funds its development.'
    ),
    heading(fr ? 'Huit conversations pour commencer' : 'Eight conversations to begin with'),
    paragraph(
      fr
        ? 'Dans l’application, vous les trouvez sur l’accueil, sous « Avec Strobi ».'
        : 'In the app, you will find them on the home screen, under “With Strobi”.'
    ),
    cards(experiences),
    button(fr ? 'Ouvrir les conversations' : 'Open the conversations', STROBI_WEB_URL),
    heading(fr ? 'Comment Strobi vous répond' : 'How Strobi answers you'),
    list(
      fr
        ? [
            'Il cherche d’abord dans les textes et les ressources de Bible Strong.',
            'Le texte biblique qu’il cite vient toujours de votre Bible, mot pour mot.',
            'Il montre ses sources, que vous ouvrez dans l’application.',
            'Sur les points débattus, il présente les différentes positions sans trancher à votre place.',
          ]
        : [
            'It first searches the texts and resources of Bible Strong.',
            'The Bible text it quotes always comes from your Bible, word for word.',
            'It shows its sources, which you open in the app.',
            'On debated points, it presents the different positions without deciding for you.',
          ]
    ),
    paragraph(
      fr
        ? 'Sur un verset, touchez « Explication » pour le comprendre dans son contexte.'
        : 'On a verse, tap “Explanation” to understand it in its context.'
    ),
    ...(trial
      ? [
          paragraph(
            fr
              ? `Vous pouvez annuler l’essai à tout moment, ${storePlace(language, store)}. Rien ne vous sera facturé avant le ${formatDate(language, trialEndsAt)}.`
              : `You can cancel the trial at any time, ${storePlace(language, store)}. Nothing will be charged before ${formatDate(language, trialEndsAt)}.`
          ),
        ]
      : []),
    signature(SIGNATURE, common[language].reply),
  ]

  return renderMail({
    language,
    subject,
    preheader: fr ? 'Strobi vous répond désormais sans limite.' : 'Strobi now answers you without limit.',
    blocks,
    footer: {
      line: common[language].footer,
      links: [{ label: common[language].download, href: siteUrl(language, '/download') }],
    },
  })
}

export type CancellationInput = {
  language: MailLanguage
  /** The reader stopped a free trial, not a paid subscription. */
  trial: boolean
  /** When Premium stops: the end of the trial or of the paid period. */
  endsAt: number
  /** Page that records the answer, with the mail's id; the reason is added to it. */
  feedbackUrl: string
}

export const feedbackLink = (feedbackUrl: string, reason?: CancellationReason, extra?: string) => {
  const url = new URL(feedbackUrl)
  if (reason) url.searchParams.set('reason', reason)
  if (extra) url.searchParams.set(extra, '1')
  return url.toString()
}

export const renderCancellation = ({ language, trial, endsAt, feedbackUrl }: CancellationInput): Mail => {
  const fr = language === 'fr'
  const date = formatDate(language, endsAt)

  const blocks = [
    eyebrow('Premium'),
    title(
      fr
        ? trial
          ? 'Merci d’avoir essayé Premium'
          : 'Votre abonnement ne sera pas renouvelé'
        : trial
          ? 'Thank you for trying Premium'
          : 'Your subscription will not renew'
    ),
    paragraph(
      fr
        ? trial
          ? `Votre essai reste actif jusqu’au ${date}, et rien ne vous sera facturé.`
          : `Premium reste actif jusqu’au ${date}. Merci pour votre soutien pendant ce temps.`
        : trial
          ? `Your trial stays active until ${date}, and nothing will be charged.`
          : `Premium stays active until ${date}. Thank you for your support during this time.`
    ),
    paragraph(
      fr
        ? 'Pouvez-vous nous dire pourquoi ? Choisissez une réponse ci-dessous : chacune est lue.'
        : 'Could you tell us why? Choose an answer below: each one is read.'
    ),
    ...CANCELLATION_REASONS.map(reason => choice(REASON_LABELS[language][reason], feedbackLink(feedbackUrl, reason))),
    { html: '<div style="height:12px;line-height:12px">&nbsp;</div>', text: '' },
    paragraph(
      fr
        ? 'Bible Strong reste entièrement gratuit : vos Bibles, vos notes, vos études et vos surlignages restent là, et Strobi vous répond encore quelques fois par jour.'
        : 'Bible Strong remains completely free: your Bibles, notes, studies and highlights stay where they are, and Strobi still answers you a few times a day.'
    ),
    signature(SIGNATURE, common[language].reply),
  ]

  return renderMail({
    language,
    subject: fr
      ? trial
        ? 'Votre essai Premium : votre avis'
        : 'Votre avis sur Bible Strong Premium'
      : trial
        ? 'Your Premium trial: your opinion'
        : 'Your opinion on Bible Strong Premium',
    preheader: fr ? 'Un clic pour nous dire ce qui n’a pas marché.' : 'One click to tell us what did not work.',
    blocks,
    footer: {
      line: common[language].footer,
      links: [
        {
          label: fr ? 'Ne plus recevoir ces mails' : 'Stop receiving these emails',
          href: feedbackLink(feedbackUrl, undefined, 'unsubscribe'),
        },
      ],
    },
  })
}

export const FEEDBACK_PAGE = (language: MailLanguage) => siteUrl(language, '/premium/feedback')
