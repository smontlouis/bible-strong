/**
 * The grey clay figures the app draws for an entity without a portrait (ADR-0089), served by the
 * site from the same files. A person whose gender the page does not know is drawn as a man.
 */
const MALE_FIGURES = 5

// FNV-1a, as the app: the same unique name picks the same figure on the site and in the app.
const stableHash = (text: string) => {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

export const personPlaceholder = (uniqueName: string) =>
  `/images/entity-avatars/male-${(stableHash(uniqueName) % MALE_FIGURES) + 1}.webp`

export const PLACE_PLACEHOLDER = '/images/entity-avatars/place-1.webp'
