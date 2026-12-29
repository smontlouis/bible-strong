const BUTTON = 'button, a, [role="button"], [role="switch"], [role="tab"], [role="link"]'
/** Longer, the text of a button says what it does. « Aa » or « S » does not. */
const MAX_SIGN_LENGTH = 3
/** The titles given here, which follow the button's label; any other title is the button's own. */
const givenTitles = new WeakMap<HTMLElement, string>()

/**
 * Gives the button under the pointer the browser's tooltip, from the label it has for a screen
 * reader or from `data-title` where that one says more to the eye. React Native Web forwards no
 * `title`. A button that shows its text needs none, save in a window's header: a book or a
 * version there opens a list.
 */
export const updateButtonTitle = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return
  const button = target.closest<HTMLElement>(BUTTON)
  if (!button || (button.title && button.title !== givenTitles.get(button))) return
  const label =
    button.dataset.title ??
    button.getAttribute('aria-label') ??
    button.querySelector('[aria-label]')?.getAttribute('aria-label')
  const isSign = (button.textContent ?? '').trim().length <= MAX_SIGN_LENGTH
  // « Choose the version. Current selection: … »: the button already shows its current selection.
  const title =
    label && (isSign || button.closest('[data-window-header]')) ? label.split('. ')[0] : ''
  if (button.title === title) return
  button.title = title
  givenTitles.set(button, title)
}
