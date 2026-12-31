import type { HelpCard, HelpGuide } from './index'

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .toLowerCase()

/** A text of a card, cut at the labels of the app it names (`**label**`). */
export const splitHelpLabels = (text: string) =>
  text.split('**').flatMap((part, index) => (part ? [{ text: part, label: index % 2 === 1 }] : []))

export const plainHelpText = (text: string) => text.replaceAll('**', '')

/** Words too common to tell a card from another, in the languages of the guide. */
const COMMON = new Set(
  (
    'a an the to of in on and or how do i my de la le les un une des du et ou en sur mon ma mes je ' +
    'comment faire est d l el los las una y o como mi der die das ein eine und wie ich il lo gli e ' +
    'come het een en hoe ik mijn o os as um uma eu meu minha'
  ).split(' ')
)

const wordsOf = (text: string) =>
  fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

/** The part of a word its endings leave alone: « surligner » and « surlignages » share it. */
const stem = (word: string) => (word.length > 5 ? word.slice(0, Math.max(5, word.length - 3)) : word)

/** How well a word of the question matches a text: a whole word, its start, its stem, or nothing. */
const wordScore = (word: string, words: string[]) => {
  if (words.includes(word)) return 1
  if (words.some(other => other.startsWith(word))) return 0.7
  return words.some(other => other.startsWith(stem(word))) ? 0.4 : 0
}

/**
 * The cards that answer a question, the best first. A word counts more in the title than in the
 * summary, and more there than in the steps; every word that matters has to be found.
 */
export const searchHelpGuide = (guide: HelpGuide, query: string): HelpCard[] => {
  const all = wordsOf(query)
  const meaningful = all.filter(word => !COMMON.has(word))
  const words = meaningful.length ? meaningful : all
  if (!words.length) return []
  return guide.families
    .flatMap(family =>
      family.cards.map(card => {
        const fields: [number, string[]][] = [
          [6, wordsOf(card.title)],
          [3, wordsOf(`${card.summary} ${family.title}`)],
          [1, wordsOf([...card.steps, card.tip ?? ''].join(' '))],
        ]
        const scores = words.map(word =>
          Math.max(...fields.map(([weight, field]) => weight * wordScore(word, field)))
        )
        return { card, score: scores.includes(0) ? 0 : scores.reduce((a, b) => a + b, 0) }
      })
    )
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ card }) => card)
}
