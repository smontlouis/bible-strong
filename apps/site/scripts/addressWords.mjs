// How a title is written in an address, for the sections whose addresses follow their titles.

/** What a language writes its own way in an address: `David’s harp` is `davids-harp`. */
const SPELLINGS = {
  de: text => text.replace(/[äöü]/giu, letter => `${letter}e`),
  en: text => text.replace(/[’']/gu, ''),
}

/** Lowercase words joined by hyphens. */
export const slugOf = (text, language) =>
  (SPELLINGS[language]?.(text) ?? text)
    .replace(/ß/gu, 'ss')
    .replace(/œ/giu, 'oe')
    .replace(/æ/giu, 'ae')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-|-$/gu, '')
