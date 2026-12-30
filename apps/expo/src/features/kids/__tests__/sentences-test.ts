import { sentenceStarts } from '../kidsCatalog'

const sentences = (text: string) => {
  const words = text.match(/\S+/g)!
  const starts = sentenceStarts(text)
  return starts.map((start, index) => words.slice(start, starts[index + 1]).join(' '))
}

describe('the sentences a listener goes to', () => {
  it('keeps the short ones with the one before, and a mark with what it closes', () => {
    expect(
      sentences('Il est tout seul ici. Et puis… Croa ! Croa ! Un corbeau arrive, avec du pain.')
    ).toEqual([
      'Il est tout seul ici.',
      'Et puis… Croa ! Croa !',
      'Un corbeau arrive, avec du pain.',
    ])
  })
  it('opens on a quotation', () => {
    expect(
      sentences('Dieu parle à Élie. « Pars vite, et cache-toi ! » Élie part tout de suite.')
    ).toEqual(['Dieu parle à Élie.', '« Pars vite, et cache-toi ! »', 'Élie part tout de suite.'])
  })
})
