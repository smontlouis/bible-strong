import type { ResourceLanguage } from '../resources/publicSite'

/** The page that presents Strobi, the study assistant. */
export const STROBI_PATHS: Record<ResourceLanguage, string> = {
  en: '/strobi',
  fr: '/fr/strobi',
}

/** The web app opens Strobi's window on this address (`AssistantLauncher.web.tsx`). */
export const STROBI_WEB_APP_URL = 'https://web.bible-strong.app/home?strobi=open'

/** A verse of the journey, read in the page's version. */
export type StrobiVerse = { book: number; chapter: number; verse: number; label: string }

/**
 * A piece of Strobi's answer: plain text, a Strong number, or a verse. The answer is the one the
 * app's onboarding shows (`onboarding.abel.sceneStrobi.answer`), its references set as links.
 */
export type AnswerPart = { text: string } | { strong: string } | { verse: StrobiVerse }

/** One thing Strobi does, said in a label, and the state of the catalogue it plays for it. */
export type StrobiScene = { state: string; label: string }

/** A source the answer opens: a Strong entry or a verse, with what it says. */
export type StrobiSource =
  | { strong: string; word: string; transliteration: string; meaning: string }
  | { verse: StrobiVerse; text: string }

type StrobiMessages = {
  meta: { title: string; description: string }
  eyebrow: string
  title: string
  intro: string
  ask: string
  download: string
  more: string
  pet: string
  journey: {
    label: string
    steps: string[]
    reference: string
    verse: { before: string; word: string; after: string }
    askTitle: string
    question: string
    send: string
    answerTitle: string
    thinking: string
    answer: AnswerPart[]
    caution: string
    sourcesTitle: string
    sources: StrobiSource[]
    abilitiesTitle: string
    abilities: StrobiScene[]
    readingTitle: string
    reading: StrobiScene[]
    readingExample: string
    finaleTitle: string
    finaleBody: string
    plans: string
  }
  plans: {
    title: string
    free: { title: string; body: string }
    premium: { title: string; body: string }
    account: string
  }
  trust: { title: string; body: string }
}

const GENESIS_4_8 = { book: 1, chapter: 4, verse: 8 }
const ECCLESIASTES_1_2 = { book: 21, chapter: 1, verse: 2 }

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
    more: 'Tout sur Strobi',
    pet: 'Faire réagir Strobi',
    journey: {
      label: 'Strobi, l’assistant d’étude',
      steps: ['La question', 'La réponse', 'Les sources', 'Avec vous', 'Dans la lecture', 'À vous'],
      reference: 'Genèse 4:2 (LSG)',
      verse: {
        before: 'Elle enfanta encore son frère ',
        word: 'Abel',
        after: '. Abel fut berger, et Caïn fut laboureur.',
      },
      askTitle: 'Une question en chemin ? Demandez à Strobi',
      question: 'Pourquoi Abel veut-il dire « souffle » ?',
      send: 'Envoyer la question',
      answerTitle: 'Il cherche, puis il répond',
      thinking: 'Strobi cherche dans les textes…',
      answer: [
        { text: 'En hébreu, Abel se dit Hevel ' },
        { strong: 'H1893' },
        { text: ', le même mot que hevel ' },
        { strong: 'H1892' },
        { text: ' : un souffle, une buée. C’est lui qui ouvre l’Ecclésiaste : « Vanité des vanités » ' },
        { verse: { ...ECCLESIASTES_1_2, label: 'Ecclésiaste 1:2' } },
        { text: '. Un nom qui annonce une vie brève, comme un souffle ' },
        { verse: { ...GENESIS_4_8, label: 'Genèse 4:8' } },
        { text: '.' },
      ],
      caution: 'Strobi peut se tromper : vérifiez dans le texte.',
      sourcesTitle: 'Chaque réponse montre ses sources',
      sources: [
        { strong: 'H1893', word: 'הֶ֫בֶל', transliteration: 'Hebel', meaning: 'Abel, second fils d’Adam et Ève' },
        { strong: 'H1892', word: 'הֶ֫בֶל', transliteration: 'hebel', meaning: 'vapeur, souffle ; vanité' },
        {
          verse: { ...ECCLESIASTES_1_2, label: 'Ecclésiaste 1:2' },
          text: 'Vanité des vanités, dit l’Ecclésiaste, vanité des vanités, tout est vanité.',
        },
        {
          verse: { ...GENESIS_4_8, label: 'Genèse 4:8' },
          text: 'Cependant, Caïn adressa la parole à son frère Abel ; mais, comme ils étaient dans les champs, Caïn se jeta sur son frère Abel, et le tua.',
        },
      ],
      abilitiesTitle: 'Il étudie avec vous',
      abilities: [
        { state: 'searching', label: 'Il cherche dans les dictionnaires, les commentaires et les numéros Strong' },
        { state: 'reading', label: 'Il cite le texte de votre Bible' },
        { state: 'curious', label: 'Il présente les compréhensions sans trancher' },
        { state: 'listening', label: 'Vous lui écrivez ou vous lui parlez' },
        { state: 'happy', label: 'Vos conversations vous suivent partout' },
      ],
      readingTitle: 'Il a déjà préparé votre lecture',
      reading: [
        { state: 'writing', label: 'Une explication pour chaque verset' },
        { state: 'reading', label: 'Une introduction pour chaque chapitre' },
        { state: 'proud', label: 'Une introduction pour chaque livre' },
        { state: 'thinking', label: 'Des questions pour méditer chaque jour' },
      ],
      readingExample: 'Lire l’introduction de l’Évangile selon Jean',
      finaleTitle: 'Posez-lui votre première question',
      finaleBody: 'Strobi vous attend dans Bible Strong, sur le web, votre téléphone et votre ordinateur.',
      plans: 'Des questions chaque jour avec un compte gratuit, sans limite avec Premium.',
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
    more: 'All about Strobi',
    pet: 'Make Strobi react',
    journey: {
      label: 'Strobi, the study assistant',
      steps: ['The question', 'The answer', 'The sources', 'With you', 'In your reading', 'Your turn'],
      reference: 'Genesis 4:2 (KJV)',
      verse: {
        before: 'And she again bare his brother ',
        word: 'Abel',
        after: '. And Abel was a keeper of sheep, but Cain was a tiller of the ground.',
      },
      askTitle: 'A question on the way? Ask Strobi',
      question: 'Why does Abel mean “breath”?',
      send: 'Send the question',
      answerTitle: 'It searches, then it answers',
      thinking: 'Strobi is searching the texts…',
      answer: [
        { text: 'In Hebrew, Abel is Hevel ' },
        { strong: 'H1893' },
        { text: ', the same word as hevel ' },
        { strong: 'H1892' },
        { text: ': a breath, a vapour. It opens Ecclesiastes: “Vanity of vanities” ' },
        { verse: { ...ECCLESIASTES_1_2, label: 'Ecclesiastes 1:2' } },
        { text: '. A name that foretells a short life, like a breath ' },
        { verse: { ...GENESIS_4_8, label: 'Genesis 4:8' } },
        { text: '.' },
      ],
      caution: 'Strobi can make mistakes: check against the text.',
      sourcesTitle: 'Each answer shows its sources',
      sources: [
        { strong: 'H1893', word: 'הֶ֫בֶל', transliteration: 'Hebel', meaning: 'Abel, the son of Adam' },
        { strong: 'H1892', word: 'הֶ֫בֶל', transliteration: 'hebel', meaning: 'emptiness or vanity, something transitory' },
        {
          verse: { ...ECCLESIASTES_1_2, label: 'Ecclesiastes 1:2' },
          text: 'Vanity of vanities, saith the Preacher, vanity of vanities; all is vanity.',
        },
        {
          verse: { ...GENESIS_4_8, label: 'Genesis 4:8' },
          text: 'And Cain talked with Abel his brother: and it came to pass, when they were in the field, that Cain rose up against Abel his brother, and slew him.',
        },
      ],
      abilitiesTitle: 'It studies with you',
      abilities: [
        { state: 'searching', label: 'It searches the dictionaries, commentaries and Strong’s numbers' },
        { state: 'reading', label: 'It quotes the text of your Bible' },
        { state: 'curious', label: 'It sets out the understandings without deciding' },
        { state: 'listening', label: 'You type to it or you talk to it' },
        { state: 'happy', label: 'Your conversations follow you everywhere' },
      ],
      readingTitle: 'It has already prepared your reading',
      reading: [
        { state: 'writing', label: 'An explanation for every verse' },
        { state: 'reading', label: 'An introduction for every chapter' },
        { state: 'proud', label: 'An introduction for every book' },
        { state: 'thinking', label: 'Questions to ponder every day' },
      ],
      readingExample: 'Read the introduction to the Gospel of John',
      finaleTitle: 'Ask it your first question',
      finaleBody: 'Strobi is waiting for you in Bible Strong, on the web, your phone and your computer.',
      plans: 'Questions every day with a free account, unlimited with Premium.',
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
  },
}

export const strobiMessages = (language: ResourceLanguage) => MESSAGES[language]
