import type { PassageMediaCategory, PassageMediaVideo } from '~features/bible/passageMedia'

/**
 * How the « Vidéos BibleProject » page arranges the whole catalogue: « Comment lire la Bible ? »
 * first, then a page per book, then shelves by kind of video. Pure, so it is tested on the
 * bundled catalogue.
 */

// Editorial order of the 19 episodes published in BibleProject's
// "How to Read the Bible" collection.
const HOW_TO_READ_THE_BIBLE_WORK_IDS = [
  'associated-resource-ak06MSETeo4',
  'associated-resource-7_CGP-12AE0',
  'associated-resource-ebI_4ZxcAMk',
  'associated-resource-VhmlJBUIoLk',
  'associated-resource-FqXKc81z7Oc',
  'associated-resource-0EQDGax19xk',
  'associated-resource-7FuT8WtoAK0',
  'associated-resource-j5qdaWO9wp8',
  'associated-resource-IQhUpoYAnKQ',
  'associated-resource-L9W5afjndtU',
  'associated-resource-dpny22k_7uk',
  'associated-resource-QmrpB52gWwM',
  'associated-resource-Sew1kBIe-W0',
  'associated-resource-WJgt1vRkPbI',
  'associated-resource-L0-8nUbfW5w',
  'associated-resource-IT3LVWWuDDo',
  'associated-resource-GZuceW7eh5M',
  'associated-resource-ZPZ2uABVMKA',
  'associated-resource-Tn09RdxfqbM',
] as const

const HOW_TO_READ_THE_BIBLE_ORDER = new Map<string, number>(
  HOW_TO_READ_THE_BIBLE_WORK_IDS.map((workId, index) => [workId, index])
)

/** Shelves of the main page, in order. Book overviews and collections live in the book pages. */
export const LIBRARY_SHELVES = [
  'how-to-read',
  'theme',
  'word-study',
  'visual-commentary',
  'short',
  'podcast',
  'classroom',
  'long-form',
  'uncategorized',
] as const satisfies readonly PassageMediaCategory[]

export type LibraryShelfId = (typeof LIBRARY_SHELVES)[number]

export const isLibraryShelfId = (value: unknown): value is LibraryShelfId =>
  typeof value === 'string' && (LIBRARY_SHELVES as readonly string[]).includes(value)

/** Where a video first lands in the Bible, to sort a shelf from Genesis to Revelation. */
const canonicalPosition = (video: PassageMediaVideo) => {
  const book = video.books[0]
  return book === undefined
    ? Number.MAX_SAFE_INTEGER
    : book * 1_000_000 + (video.bookPositions[book] ?? 0)
}

const byCanonicalPosition = (left: PassageMediaVideo, right: PassageMediaVideo) =>
  canonicalPosition(left) - canonicalPosition(right)

const howToReadOrder = (video: PassageMediaVideo) =>
  HOW_TO_READ_THE_BIBLE_ORDER.get(video.workId) ?? Number.MAX_SAFE_INTEGER

export type LibraryShelf = { id: LibraryShelfId; videos: PassageMediaVideo[] }

/** The videos of one shelf, in its order: the series' own order for « Comment lire », else canonical. */
export const getShelfVideos = (
  videos: PassageMediaVideo[],
  shelf: LibraryShelfId
): PassageMediaVideo[] => {
  const shelfVideos = videos.filter(video => video.categories.includes(shelf))
  if (shelf !== 'how-to-read') return shelfVideos.sort(byCanonicalPosition)
  // The series first, in its order; other reading guides after it (e.g. « Les livres de Salomon »).
  return shelfVideos.sort(
    (left, right) =>
      howToReadOrder(left) - howToReadOrder(right) || byCanonicalPosition(left, right)
  )
}

/** The main page's shelves that have videos in this language. */
export const getLibraryShelves = (videos: PassageMediaVideo[]): LibraryShelf[] =>
  LIBRARY_SHELVES.map(id => ({ id, videos: getShelfVideos(videos, id) })).filter(
    shelf => shelf.videos.length > 0
  )

/** Number of videos per book, for the books that have at least one. */
export const getBookVideoCounts = (videos: PassageMediaVideo[]): Map<number, number> => {
  const counts = new Map<number, number>()
  videos.forEach(video =>
    video.books.forEach(book => counts.set(book, (counts.get(book) ?? 0) + 1))
  )
  return counts
}

/** Sections of a book page, in order. */
export const BOOK_SECTIONS = ['overview', 'along', 'themes', 'reading', 'other'] as const
export type BookSectionId = (typeof BOOK_SECTIONS)[number]

const bookSectionOf = (video: PassageMediaVideo): BookSectionId => {
  const { categories } = video
  if (categories.includes('book-overview')) return 'overview'
  if (categories.includes('book-collection') || categories.includes('visual-commentary'))
    return 'along'
  if (
    categories.includes('theme') ||
    categories.includes('word-study') ||
    categories.includes('short')
  )
    return 'themes'
  if (categories.includes('how-to-read')) return 'reading'
  return 'other'
}

export type BookSection = { id: BookSectionId; videos: PassageMediaVideo[] }

/**
 * A book's videos: its overview, then those that walk through it chapter by chapter, then the
 * themes and words it carries, then the guides to read it. Each in the book's own order.
 */
export const getBookSections = (videos: PassageMediaVideo[], book: number): BookSection[] => {
  const bookVideos = videos
    .filter(video => video.books.includes(book))
    .sort((left, right) => (left.bookPositions[book] ?? 0) - (right.bookPositions[book] ?? 0))
  return BOOK_SECTIONS.map(id => ({
    id,
    videos: bookVideos.filter(video => bookSectionOf(video) === id),
  })).filter(section => section.videos.length > 0)
}
