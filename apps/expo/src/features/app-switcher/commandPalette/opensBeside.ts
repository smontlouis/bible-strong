import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'

/** What is chosen in the palette opens beside the Tabs on screen, instead of in a Tab of its own. */
export const opensBesideAtom = atomWithAsyncStorage<boolean>('commandPaletteOpensBeside', false)
