/** @jest-environment jsdom */
import { findPageVerse, findPageVerses, getBiblePage, setPageHeaderHeight } from '../biblePage'

// Two readers side by side: each has its own verse 1.
const renderTwoReaders = () => {
  document.body.innerHTML = `
    <div data-bible-page><p id="inside-1"></p><i id="verset-1">Jean</i><i id="verset-2">2</i></div>
    <div data-bible-page><p id="inside-2"></p><i id="verset-1">Matthieu</i></div>
  `
}

describe('Bible page', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    document.documentElement.removeAttribute('style')
  })

  it('finds the verses of its own reader', () => {
    renderTwoReaders()
    const second = document.getElementById('inside-2')

    expect(findPageVerse(second, 'verset-1')?.textContent).toBe('Matthieu')
    expect(findPageVerse(second, 'verset-2')).toBeNull()
    expect(findPageVerses(document.getElementById('inside-1'))).toHaveLength(2)
  })

  it('gives each reader its own header height', () => {
    renderTwoReaders()
    setPageHeaderHeight(document.getElementById('inside-2'), 90)

    const [first, second] = document.querySelectorAll<HTMLElement>('[data-bible-page]')
    expect(first.style.getPropertyValue('--header-height')).toBe('')
    expect(second.style.getPropertyValue('--header-height')).toBe('90px')
  })

  it('takes the whole document outside a reader', () => {
    expect(getBiblePage(null)).toBe(document)
    setPageHeaderHeight(null, 54)
    expect(document.documentElement.style.getPropertyValue('--header-height')).toBe('54px')
  })
})
