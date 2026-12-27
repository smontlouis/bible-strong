/**
 * « Bible Strong Kids »: the children's stories, a section still in development. It shows only
 * where `EXPO_PUBLIC_KIDS_MEDIA_URL` names the folder that serves its texts and pictures
 * (`https://media.bible-strong.app/kids`), so no published version has it.
 */
const MEDIA_URL = (process.env.EXPO_PUBLIC_KIDS_MEDIA_URL ?? '').replace(/\/$/, '')

export const isKidsEnabled = MEDIA_URL !== ''

export const KIDS_PATH = '/kids'
export const KIDS_READER_PATH = '/kids/read'
export const KIDS_SERIES_PATH = '/kids/series'

/** Whether a page belongs to the section, where the app's own floating pieces step aside. */
export const isKidsPath = (pathname: string) =>
  pathname === KIDS_PATH || pathname.startsWith(`${KIDS_PATH}/`)

export const kidsMedia = (key: string) => `${MEDIA_URL}/${key}`

// The pictures by their names: `kidsFiles.ts` knows where each one is, here or on the media host.
export const pagePicture = (storyId: string, page: number) => `p/${storyId}-${page}`
export const coverPicture = (storyId: string) => `t/${storyId}`
export const portraitPicture = (slug: string) => `v/${slug}`
/** A slice of the painted path; `low` is the same at a quarter of its size, a few kilobytes. */
export const slicePicture = (index: number, low = false) =>
  `b/${low ? 'low/' : ''}${String(index).padStart(2, '0')}`
export const decorPicture = (name: string) => `d/${name}`
/** The sheet of a drawn loop. */
export const loopPicture = (name: string) => `a/${name}`
