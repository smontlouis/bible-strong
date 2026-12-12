import {
  personalItemKeyFromLink,
  personalItemLink,
  resolvePersonalCitations,
  withoutPersonalCitations,
} from '../personalCitations'

const P = (id: string) => `https://bible-strong.app/assistant-source/${id}`

describe('personal citations', () => {
  it('points each numbered citation at its item and drops a number the question did not send', () => {
    const text = `Votre [note du 3 mars](${P('p1')}) et [celle-ci](${P('p9')}), selon [Calvin](${P('s1')}).`
    expect(resolvePersonalCitations(text, [{ id: 'p1', key: 'note:43-3-16/43-3-17' }])).toBe(
      `Votre [note du 3 mars](https://bible-strong.app/assistant-source/personal/note%3A43-3-16%2F43-3-17) et celle-ci, selon [Calvin](${P('s1')}).`
    )
  })

  it('drops a number written without a link', () => {
    expect(
      resolvePersonalCitations(
        'puis kabash pour assujettir la terre (p8). Voir [p2] et (p3, p4) ; (p.8) reste.',
        []
      )
    ).toBe('puis kabash pour assujettir la terre. Voir et ; (p.8) reste.')
  })

  it('reads the item back from its link, and nothing else', () => {
    expect(personalItemKeyFromLink(personalItemLink('note:43-3-16/43-3-17'))).toBe(
      'note:43-3-16/43-3-17'
    )
    expect(personalItemKeyFromLink(personalItemLink('study:abc'))).toBe('study:abc')
    expect(personalItemKeyFromLink(personalItemLink('strong:G25'))).toBeUndefined()
    expect(personalItemKeyFromLink(`${P('personal')}/note:a/b`)).toBeUndefined()
    expect(personalItemKeyFromLink(P('s1'))).toBeUndefined()
    expect(personalItemKeyFromLink('https://example.com/personal/note%3Aa')).toBeUndefined()
  })

  it('keeps only the words of the reader’s own citations for the memory', () => {
    expect(
      withoutPersonalCitations(
        `[« La grâce »](${P('p2')}), [ma note](${personalItemLink('note:n1')}) et [Calvin](${P('s1')}).`
      )
    ).toBe(`« La grâce », ma note et [Calvin](${P('s1')}).`)
  })
})
