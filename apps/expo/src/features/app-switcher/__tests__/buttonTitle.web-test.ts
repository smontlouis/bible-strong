/** @jest-environment jsdom */
import { updateButtonTitle } from '../buttonTitle.web'

const hover = (html: string) => {
  document.body.innerHTML = html
  const button = document.querySelector<HTMLElement>('#button')!
  updateButtonTitle(button.firstElementChild ?? button)
  return button
}

describe('updateButtonTitle', () => {
  it('names a button without a text by its label, and follows the label', () => {
    const button = hover('<div id="button" role="button" aria-label="Lire"><svg></svg></div>')
    expect(button.title).toBe('Lire')
    button.setAttribute('aria-label', 'Pause')
    updateButtonTitle(button)
    expect(button.title).toBe('Pause')
  })

  it('names a button that shows a sign, not one that shows its text', () => {
    expect(hover('<button id="button" aria-label="Police">Aa</button>').title).toBe('Police')
    expect(hover('<button id="button" aria-label="Accueil">Accueil</button>').title).toBe('')
  })

  it('says in a header what a button opens, without what it already shows', () => {
    const button = hover(
      `<div data-window-header="tab"><button id="button"
        aria-label="Choisir le livre. Sélection actuelle : Jean 6">Jean 6</button></div>`
    )
    expect(button.title).toBe('Choisir le livre')
  })

  it('keeps the title a button already has, and prefers the one made for the eye', () => {
    expect(
      hover('<button id="button" title="Nouvel onglet (⌘T)" aria-label="Nouvel onglet"></button>')
        .title
    ).toBe('Nouvel onglet (⌘T)')
    expect(
      hover('<button id="button" data-title="Délier" aria-label="Suivre"></button>').title
    ).toBe('Délier')
  })
})
