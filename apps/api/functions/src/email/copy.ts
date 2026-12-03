// Words of the Premium mails, French first (design system, « Content »): « vous », sentence case,
// typographic punctuation, no emoji, no exclamation mark.

export type MailLanguage = 'fr' | 'en'

export const EXPERIENCE_IDS = [
  'lectio-divina',
  'pray-passage',
  'encouragement',
  'compare-translations',
  'debated-point',
  'prepare-sermon',
  'lead-group',
  'tell-children',
] as const

export type ExperienceId = (typeof EXPERIENCE_IDS)[number]

// The cards of the app's « Avec Strobi » (apps/expo i18n, strobiExperiences.<id>.title / line1).
const EXPERIENCES: Record<MailLanguage, Record<ExperienceId, { title: string; line: string }>> = {
  fr: {
    'lectio-divina': { title: 'Lectio Divina', line: 'On se pose devant Dieu, puis on lit un verset lentement.' },
    'pray-passage': { title: 'Prier avec un passage', line: 'Faire d’un passage une prière, avec vos mots.' },
    encouragement: { title: 'Encouragement', line: 'Des passages qui parlent de ce que vous traversez.' },
    'compare-translations': { title: 'Comparer les traductions', line: 'Les versions côte à côte, et d’où viennent les différences.' },
    'debated-point': { title: 'Un point débattu', line: 'Chaque lecture avec ses arguments, sans trancher à votre place.' },
    'prepare-sermon': { title: 'Préparer une prédication', line: 'Un plan, des illustrations et une application.' },
    'lead-group': { title: 'Animer un groupe', line: 'Des questions pour ouvrir, creuser et appliquer.' },
    'tell-children': { title: 'Raconter à des enfants', line: 'L’histoire en mots simples, et une question pour finir.' },
  },
  en: {
    'lectio-divina': { title: 'Lectio Divina', line: 'Be still before God, then read one verse slowly.' },
    'pray-passage': { title: 'Pray with a passage', line: 'Turn a passage into a prayer, in your own words.' },
    encouragement: { title: 'Encouragement', line: 'Passages that speak to what you are going through.' },
    'compare-translations': { title: 'Compare translations', line: 'The versions side by side, and where they differ.' },
    'debated-point': { title: 'A debated point', line: 'Each reading with its arguments, without deciding for you.' },
    'prepare-sermon': { title: 'Prepare a sermon', line: 'An outline, illustrations and an application.' },
    'lead-group': { title: 'Lead a group', line: 'Questions to open, dig deeper and apply.' },
    'tell-children': { title: 'Tell it to children', line: 'The story in simple words, with a question at the end.' },
  },
}

export const experience = (language: MailLanguage, id: ExperienceId) => EXPERIENCES[language][id]

/** Why a reader stopped Premium. The keys are stored; the labels are shown. */
export const CANCELLATION_REASONS = ['price', 'usage', 'quality', 'trial-only', 'problem', 'other'] as const
export type CancellationReason = (typeof CANCELLATION_REASONS)[number]

export const REASON_LABELS: Record<MailLanguage, Record<CancellationReason, string>> = {
  fr: {
    price: 'C’est trop cher pour moi',
    usage: 'Je n’utilise pas assez Strobi',
    quality: 'Les réponses ne m’ont pas convaincu',
    'trial-only': 'Je voulais seulement essayer',
    problem: 'Un problème technique ou de paiement',
    other: 'Une autre raison',
  },
  en: {
    price: 'It is too expensive for me',
    usage: 'I don’t use Strobi enough',
    quality: 'The answers did not convince me',
    'trial-only': 'I only wanted to try it',
    problem: 'A technical or payment problem',
    other: 'Another reason',
  },
}

export type Store = 'app-store' | 'play-store' | 'web' | 'other'

// As the app's FAQ says it (faq.premiumManageAnswer).
const STORE_PLACE: Record<MailLanguage, Record<Store, string>> = {
  fr: {
    'app-store': 'dans les réglages de votre compte Apple',
    'play-store': 'dans Google Play',
    web: 'depuis « Gérer mon abonnement », sur la page Bible Strong Premium',
    other: 'depuis « Gérer mon abonnement », sur la page Bible Strong Premium',
  },
  en: {
    'app-store': 'in your Apple account settings',
    'play-store': 'in Google Play',
    web: 'from “Manage my subscription”, on the Bible Strong Premium page',
    other: 'from “Manage my subscription”, on the Bible Strong Premium page',
  },
}

export const storePlace = (language: MailLanguage, store: Store) => STORE_PLACE[language][store]

export const formatDate = (language: MailLanguage, ms: number) =>
  new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  }).format(new Date(ms))

export const SIGNATURE = 'Stéphane'

export const common = {
  fr: {
    reply: 'Une question, une idée ? Répondez simplement à ce mail, je le lis.',
    footer: 'Le Studio 316 · Bible Strong',
    openApp: 'Ouvrir Bible Strong',
    download: 'Télécharger l’application',
  },
  en: {
    reply: 'A question, an idea? Just reply to this email, I read it.',
    footer: 'Le Studio 316 · Bible Strong',
    openApp: 'Open Bible Strong',
    download: 'Download the app',
  },
} as const
