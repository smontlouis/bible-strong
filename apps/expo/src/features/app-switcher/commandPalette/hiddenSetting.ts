const MIN_LETTERS = 6

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Whether the reader is typing the name of a hidden setting: its first letters, with or without
 * accents, and enough of them for an ordinary search not to bring it up.
 */
export const asksForHiddenSetting = (query: string, name: string) => {
  const typed = plain(query)
  return typed.length >= MIN_LETTERS && plain(name).startsWith(typed)
}
