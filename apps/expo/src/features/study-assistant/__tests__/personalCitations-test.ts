import { withoutPersonalCitations } from '../personalCitations'

describe('withoutPersonalCitations', () => {
  it('keeps the words of a citation of the reader’s own data and nothing else', () => {
    expect(
      withoutPersonalCitations(
        'Votre note [« La grâce »](https://bible-strong.app/assistant-source/p2) rejoint [Calvin](https://bible-strong.app/assistant-source/s1).'
      )
    ).toBe(
      'Votre note « La grâce » rejoint [Calvin](https://bible-strong.app/assistant-source/s1).'
    )
  })
})
