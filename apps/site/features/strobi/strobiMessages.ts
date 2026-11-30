import type { ResourceLanguage } from '../resources/publicSite'

/** The page that presents Strobi, the study assistant. */
export const STROBI_PATHS: Record<ResourceLanguage, string> = {
  en: '/strobi',
  fr: '/fr/strobi',
}

/** The web app opens Strobi's window on this address (`AssistantLauncher.web.tsx`). */
export const STROBI_WEB_APP_URL = 'https://web.bible-strong.app/home?strobi=open'

/**
 * A piece of Strobi's answer: plain text, a Strong number, or a verse. The answer is the one the
 * app's onboarding shows (`onboarding.abel.sceneStrobi.answer`), its references set as links.
 */
export type AnswerPart =
  | { text: string }
  | { strong: string }
  | { verse: { book: number; chapter: number; verse: number; label: string } }

/** One thing Strobi does, said in a label, and the state of the catalogue it plays for it. */
export type StrobiScene = { state: string; label: string }

type StrobiMessages = {
  meta: { title: string; description: string }
  eyebrow: string
  title: string
  intro: string
  ask: string
  download: string
  pet: string
  demo: {
    eyebrow: string
    title: string
    body: string
    reading: string
    question: string
    send: string
    thinking: string
    answerLabel: string
    answer: AnswerPart[]
    sources: string
    again: string
    caution: string
  }
  abilities: { title: string; body: string; scenes: StrobiScene[] }
  reading: {
    title: string
    body: string
    scenes: StrobiScene[]
    example: string
  }
  plans: {
    title: string
    free: { title: string; body: string }
    premium: { title: string; body: string }
    account: string
  }
  trust: { title: string; body: string }
  closing: { title: string; body: string }
  home: { eyebrow: string; title: string; body: string; meet: string }
}

const MESSAGES: Record<ResourceLanguage, StrobiMessages> = {
  fr: {
    meta: {
      title: 'Strobi – l’assistant d’étude de la Bible | Bible Strong',
      description:
        'Posez vos questions sur un passage : Strobi cherche dans les dictionnaires, les commentaires et les numéros Strong de Bible Strong, et vous montre d’où vient chaque réponse.',
    },
    eyebrow: 'Assistant d’étude',
    title: 'Rencontrez Strobi.',
    intro:
      'Un passage vous interroge ? Strobi cherche avec vous dans les textes et les ressources de Bible Strong, et vous montre d’où vient chaque réponse.',
    ask: 'Poser une question à Strobi',
    download: 'Télécharger l’app',
    pet: 'Faire réagir Strobi',
    demo: {
      eyebrow: 'En lisant',
      title: 'Une question en chemin ?',
      body: 'Vous lisez Genèse 4 et un nom vous arrête. Demandez à Strobi.',
      reading: 'Genèse 4:2 (LSG)',
      question: 'Pourquoi Abel veut-il dire « souffle » ?',
      send: 'Envoyer la question',
      thinking: 'Strobi cherche dans les textes…',
      answerLabel: 'Strobi',
      answer: [
        { text: 'En hébreu, Abel se dit Hevel ' },
        { strong: 'H1893' },
        { text: ', le même mot que hevel ' },
        { strong: 'H1892' },
        { text: ' : un souffle, une buée. C’est lui qui ouvre l’Ecclésiaste : « Vanité des vanités » ' },
        { verse: { book: 21, chapter: 1, verse: 2, label: 'Ecclésiaste 1:2' } },
        { text: '. Un nom qui annonce une vie brève, comme un souffle ' },
        { verse: { book: 1, chapter: 4, verse: 8, label: 'Genèse 4:8' } },
        { text: '.' },
      ],
      sources: 'Sources de la réponse',
      again: 'Reposer la question',
      caution: 'Strobi peut se tromper : vérifiez dans le texte.',
    },
    abilities: {
      title: 'Il étudie avec vous',
      body: 'Strobi ne remplace pas votre lecture. Il l’accompagne, avec ce que Bible Strong contient.',
      scenes: [
        { state: 'searching', label: 'Il cherche dans les dictionnaires, les commentaires et les numéros Strong' },
        { state: 'reading', label: 'Il cite le texte de votre Bible' },
        { state: 'approving', label: 'Il montre d’où vient chaque réponse' },
        { state: 'curious', label: 'Il présente les compréhensions sans trancher' },
        { state: 'listening', label: 'Vous lui écrivez ou vous lui parlez' },
        { state: 'happy', label: 'Vos conversations vous suivent partout' },
      ],
    },
    reading: {
      title: 'Strobi dans votre lecture',
      body: 'Il n’attend pas toujours vos questions : il a déjà préparé de quoi éclairer chaque page.',
      scenes: [
        { state: 'writing', label: 'Une explication pour chaque verset' },
        { state: 'reading', label: 'Une introduction pour chaque chapitre' },
        { state: 'proud', label: 'Une introduction pour chaque livre' },
        { state: 'thinking', label: 'Des questions pour méditer chaque jour' },
      ],
      example: 'Lire l’introduction de l’Évangile selon Jean',
    },
    plans: {
      title: 'Ouvert à tous',
      free: {
        title: 'Avec un compte gratuit',
        body: 'Des questions à Strobi chaque jour, sur tous vos appareils.',
      },
      premium: {
        title: 'Avec Premium',
        body: 'L’assistant d’étude sans limite. Et vous soutenez Bible Strong.',
      },
      account: 'Il faut un compte Bible Strong pour poser vos questions.',
    },
    trust: {
      title: 'Un outil, pas une autorité',
      body: 'Une intelligence artificielle peut se tromper. Vérifiez ce qu’il dit dans le texte : Strobi est au service de votre étude, il ne la remplace pas.',
    },
    closing: {
      title: 'Posez-lui votre première question.',
      body: 'Strobi vous attend dans Bible Strong, sur le web, votre téléphone et votre ordinateur.',
    },
    home: {
      eyebrow: 'Assistant d’étude',
      title: 'Une question en chemin ? Demandez à Strobi.',
      body: 'Strobi éclaire un passage, cherche dans les dictionnaires et les commentaires, et vous montre d’où vient chaque réponse.',
      meet: 'Rencontrer Strobi',
    },
  },
  en: {
    meta: {
      title: 'Strobi – the Bible study assistant | Bible Strong',
      description:
        'Ask your questions about a passage: Strobi searches the dictionaries, commentaries and Strong’s numbers of Bible Strong, and shows you where each answer comes from.',
    },
    eyebrow: 'Study assistant',
    title: 'Meet Strobi.',
    intro:
      'Wondering about a passage? Strobi explores it with you in the texts and resources of Bible Strong, and shows you where each answer comes from.',
    ask: 'Ask Strobi a question',
    download: 'Download the app',
    pet: 'Make Strobi react',
    demo: {
      eyebrow: 'While reading',
      title: 'A question on the way?',
      body: 'You are reading Genesis 4 and a name stops you. Ask Strobi.',
      reading: 'Genesis 4:2 (KJV)',
      question: 'Why does Abel mean “breath”?',
      send: 'Send the question',
      thinking: 'Strobi is searching the texts…',
      answerLabel: 'Strobi',
      answer: [
        { text: 'In Hebrew, Abel is Hevel ' },
        { strong: 'H1893' },
        { text: ', the same word as hevel ' },
        { strong: 'H1892' },
        { text: ': a breath, a vapour. It opens Ecclesiastes: “Vanity of vanities” ' },
        { verse: { book: 21, chapter: 1, verse: 2, label: 'Ecclesiastes 1:2' } },
        { text: '. A name that foretells a short life, like a breath ' },
        { verse: { book: 1, chapter: 4, verse: 8, label: 'Genesis 4:8' } },
        { text: '.' },
      ],
      sources: 'Sources of the answer',
      again: 'Ask again',
      caution: 'Strobi can make mistakes: check against the text.',
    },
    abilities: {
      title: 'It studies with you',
      body: 'Strobi does not replace your reading. It goes along with it, with what Bible Strong holds.',
      scenes: [
        { state: 'searching', label: 'It searches the dictionaries, commentaries and Strong’s numbers' },
        { state: 'reading', label: 'It quotes the text of your Bible' },
        { state: 'approving', label: 'It shows where each answer comes from' },
        { state: 'curious', label: 'It sets out the understandings without deciding' },
        { state: 'listening', label: 'You type to it or you talk to it' },
        { state: 'happy', label: 'Your conversations follow you everywhere' },
      ],
    },
    reading: {
      title: 'Strobi in your reading',
      body: 'It does not always wait for your questions: it has already prepared something to shed light on each page.',
      scenes: [
        { state: 'writing', label: 'An explanation for every verse' },
        { state: 'reading', label: 'An introduction for every chapter' },
        { state: 'proud', label: 'An introduction for every book' },
        { state: 'thinking', label: 'Questions to ponder every day' },
      ],
      example: 'Read the introduction to the Gospel of John',
    },
    plans: {
      title: 'Open to everyone',
      free: {
        title: 'With a free account',
        body: 'Questions to Strobi every day, on all your devices.',
      },
      premium: {
        title: 'With Premium',
        body: 'The study assistant with no limit. And you support Bible Strong.',
      },
      account: 'You need a Bible Strong account to ask your questions.',
    },
    trust: {
      title: 'A tool, not an authority',
      body: 'An artificial intelligence can be wrong. Check what it says against the text: Strobi serves your study, it does not replace it.',
    },
    closing: {
      title: 'Ask it your first question.',
      body: 'Strobi is waiting for you in Bible Strong, on the web, your phone and your computer.',
    },
    home: {
      eyebrow: 'Study assistant',
      title: 'A question on the way? Ask Strobi.',
      body: 'Strobi sheds light on a passage, searches the dictionaries and commentaries, and shows you where each answer comes from.',
      meet: 'Meet Strobi',
    },
  },
}

export const strobiMessages = (language: ResourceLanguage) => MESSAGES[language]
