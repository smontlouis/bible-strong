import { kidsMedia } from './kidsConfig'

/**
 * A ThumbHash per picture, about thirty characters that draw a blurred preview at once: covers
 * (`t`), portraits (`v`), backgrounds (`d`), and the pages of each story (`p`). They come in one
 * small file with the catalogue.
 */
export type KidsPreviews = Record<'t' | 'v' | 'd', Record<string, string>> & {
  p: Record<string, string[]>
}

let previews: KidsPreviews | undefined
export const setPreviews = (loaded: KidsPreviews | undefined) => {
  previews = loaded
}

const ROOT = kidsMedia('')

/** The preview of a picture of the section, named by its address. */
export function previewOf(uri: string): { thumbhash: string } | undefined {
  if (!previews || !uri.startsWith(ROOT)) return undefined
  const [folder, file = ''] = uri.slice(ROOT.length).split('/')
  const name = file.replace(/\.\w+$/, '')
  let thumbhash: string | undefined
  if (folder === 'p') {
    const cut = name.lastIndexOf('-')
    thumbhash = previews.p[name.slice(0, cut)]?.[Number(name.slice(cut + 1)) - 1]
  } else if (folder === 't' || folder === 'v' || folder === 'd') thumbhash = previews[folder][name]
  return thumbhash ? { thumbhash } : undefined
}
