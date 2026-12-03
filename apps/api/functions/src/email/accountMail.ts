// The welcome of a new account (ADR-0125): what the account keeps, six ways to study a passage
// (the worlds of the site's home page), Strobi, and where to find the app.

import { SIGNATURE, common, type MailLanguage } from './copy'
import { button, cards, eyebrow, heading, list, paragraph, renderMail, signature, strobiSays, title, type Mail } from './layout'

export const WEB_APP_URL = 'https://web.bible-strong.app'

// The worlds of apps/site/pages/index.tsx (home.worlds.*), on their tints (apps/site/public/email).
const WORLDS: Record<MailLanguage, { image: string; title: string; line: string }[]> = {
  fr: [
    { image: 'lexicon.jpg', title: 'Lexiques Strong', line: 'Les mots hébreux et grecs, leur sens et leurs occurrences.' },
    { image: 'compare.jpg', title: 'Comparaison', line: 'Les traductions côte à côte, et ce qui change.' },
    { image: 'dictionary.jpg', title: 'Dictionnaires', line: 'Une personne, un lieu ou une notion, sans quitter la lecture.' },
    { image: 'references.jpg', title: 'Références', line: 'Les échos d’un passage à l’autre.' },
    { image: 'themes.jpg', title: 'Thèmes', line: 'Les grands sujets bibliques et leurs textes.' },
    { image: 'commentaries.jpg', title: 'Commentaires', line: 'Le regard de théologiens et de traditions variées.' },
  ],
  en: [
    { image: 'lexicon.jpg', title: 'Strong lexicons', line: 'Hebrew and Greek words, their meaning and every occurrence.' },
    { image: 'compare.jpg', title: 'Comparison', line: 'Translations side by side, and what changes.' },
    { image: 'dictionary.jpg', title: 'Dictionaries', line: 'A person, a place or an idea, without leaving the passage.' },
    { image: 'references.jpg', title: 'References', line: 'Echoes from one passage to another.' },
    { image: 'themes.jpg', title: 'Themes', line: 'Major Bible topics and the passages that shape them.' },
    { image: 'commentaries.jpg', title: 'Commentaries', line: 'Theologians and varied traditions on the text.' },
  ],
}

const downloadUrl = (language: MailLanguage) => `https://bible-strong.app${language === 'fr' ? '/fr' : ''}/download`

export const renderAccountWelcome = ({ language }: { language: MailLanguage }): Mail => {
  const fr = language === 'fr'
  const blocks = [
    eyebrow(fr ? 'Votre compte' : 'Your account'),
    title(fr ? 'Bienvenue dans Bible Strong' : 'Welcome to Bible Strong'),
    paragraph(
      fr
        ? 'Merci d’avoir créé votre compte. Bible Strong est entièrement gratuit : les Bibles, le Strong, les dictionnaires, les commentaires et vos outils d’étude le restent.'
        : 'Thank you for creating your account. Bible Strong is completely free: the Bibles, Strong’s, the dictionaries, the commentaries and your study tools stay free.'
    ),
    heading(fr ? 'Ce que votre compte garde pour vous' : 'What your account keeps for you'),
    list(
      fr
        ? [
            'Vos notes, surlignages, études et favoris, sur tous vos appareils.',
            'Vos plans de lecture et votre progression, où que vous lisiez.',
            'Vos conversations avec Strobi, l’assistant d’étude.',
          ]
        : [
            'Your notes, highlights, studies and bookmarks, on all your devices.',
            'Your reading plans and your progress, wherever you read.',
            'Your conversations with Strobi, the study assistant.',
          ]
    ),
    heading(fr ? 'Six façons d’étudier un passage' : 'Six ways to study a passage'),
    cards(WORLDS[language]),
    heading(fr ? 'Strobi, l’assistant d’étude' : 'Strobi, the study assistant'),
    strobiSays(
      fr
        ? 'Une question sur un passage ou un mot ? Posez-la-moi : je cherche avec vous dans les textes.'
        : 'A question about a passage or a word? Ask me: I will search the texts with you.'
    , 'Strobi'),
    paragraph(
      fr
        ? 'Avec votre compte, Strobi vous répond quelques fois par jour, gratuitement. Il cite toujours votre Bible mot pour mot et montre ses sources. Pour aller plus loin, Premium lui permet de vous répondre sans limite et finance directement le développement de l’application.'
        : 'With your account, Strobi answers you a few times a day, for free. It always quotes your Bible word for word and shows its sources. To go further, Premium lets it answer you without limit and directly funds the development of the app.'
    ),
    heading(fr ? 'Partout avec vous' : 'With you everywhere'),
    paragraph(
      fr
        ? 'Retrouvez votre compte sur mobile, sur le Web et sur ordinateur.'
        : 'Find your account on mobile, on the Web and on your computer.'
    ),
    button(fr ? 'Ouvrir Bible Strong sur le Web' : 'Open Bible Strong on the Web', WEB_APP_URL),
    signature(SIGNATURE, common[language].reply),
  ]
  return renderMail({
    language,
    subject: fr ? 'Bienvenue dans Bible Strong' : 'Welcome to Bible Strong',
    preheader: fr
      ? 'Votre compte garde vos notes et vos études sur tous vos appareils.'
      : 'Your account keeps your notes and studies on all your devices.',
    blocks,
    footer: {
      line: common[language].footer,
      links: [{ label: common[language].download, href: downloadUrl(language) }],
    },
  })
}
