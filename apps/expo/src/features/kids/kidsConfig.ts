/**
 * The folder that serves the texts and pictures of « Bible Strong Kids », the children's stories
 * (ADR-0133). `EXPO_PUBLIC_KIDS_MEDIA_URL` names another one, to try a build of theirs locally.
 */
const MEDIA_URL = (
  process.env.EXPO_PUBLIC_KIDS_MEDIA_URL || 'https://media.bible-strong.app/kids'
).replace(/\/$/, '')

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
