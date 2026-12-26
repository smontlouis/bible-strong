/**
 * « Bible Strong Kids »: the children's stories, a section still in development. It shows only
 * where `EXPO_PUBLIC_KIDS_MEDIA_URL` names the folder that serves its texts and pictures, so no
 * published version has it. Nothing of that folder is in the bundle: 2,073 painted pages.
 */
const MEDIA_URL = (process.env.EXPO_PUBLIC_KIDS_MEDIA_URL ?? '').replace(/\/$/, '')

export const isKidsEnabled = MEDIA_URL !== ''

export const KIDS_PATH = '/kids'
export const KIDS_READER_PATH = '/kids/read'
export const KIDS_SERIES_PATH = '/kids/series'

/** Whether a page belongs to the section, where the app's own floating pieces step aside. */
export const isKidsPath = (pathname: string) =>
  pathname === KIDS_PATH || pathname.startsWith(`${KIDS_PATH}/`)

export const kidsMedia = (path: string) => `${MEDIA_URL}/${path}`

export const pagePicture = (storyId: string, page: number) => kidsMedia(`p/${storyId}-${page}.webp`)
export const coverPicture = (storyId: string) => kidsMedia(`t/${storyId}.webp`)
export const portraitPicture = (slug: string) => kidsMedia(`v/${slug}.webp`)
/** A slice of the painted path; `low` is the same at a quarter of its size, a few kilobytes. */
export const slicePicture = (index: number, low = false) =>
  kidsMedia(`b/${low ? 'low/' : ''}${String(index).padStart(2, '0')}.webp`)
export const decorPicture = (name: string) => kidsMedia(`d/${name}.webp`)
