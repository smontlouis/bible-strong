import { getPassageMediaVideos } from '~features/bible/passageMedia'
import {
  BOOK_SECTIONS,
  getBookSections,
  getBookVideoCounts,
  getLibraryShelves,
} from '../videoLibrary'

describe('videoLibrary on the bundled BibleProject catalogue', () => {
  it.each(['fr', 'en'] as const)('reaches every %s video from a shelf or a book page', language => {
    const videos = getPassageMediaVideos(language)
    const reachable = new Set<string>()
    getLibraryShelves(videos).forEach(shelf =>
      shelf.videos.forEach(video => reachable.add(video.editionId))
    )
    getBookVideoCounts(videos).forEach((_, book) =>
      getBookSections(videos, book).forEach(section =>
        section.videos.forEach(video => reachable.add(video.editionId))
      )
    )
    expect(videos.length).toBeGreaterThan(200)
    expect(videos.filter(video => !reachable.has(video.editionId))).toEqual([])
  })

  it('shows only videos of the language, each once', () => {
    const videos = getPassageMediaVideos('fr')
    expect(new Set(videos.map(video => video.editionId)).size).toBe(videos.length)
    expect(videos.every(video => video.editionId.endsWith(':fr'))).toBe(true)
  })

  it('opens with « Comment lire la Bible ? » in the series order', () => {
    const [first] = getLibraryShelves(getPassageMediaVideos('fr'))
    expect(first.id).toBe('how-to-read')
    expect(first.videos[0].workId).toBe('associated-resource-ak06MSETeo4')
  })

  it('gives every French book a page, overview first', () => {
    const videos = getPassageMediaVideos('fr')
    const counts = getBookVideoCounts(videos)
    expect(counts.size).toBe(66)
    const genesis = getBookSections(videos, 1)
    expect(genesis[0].id).toBe('overview')
    expect(genesis.map(section => section.id)).toEqual(
      BOOK_SECTIONS.filter(id => genesis.some(section => section.id === id))
    )
  })

  it('walks through a book in chapter order', () => {
    const luke = getBookSections(getPassageMediaVideos('fr'), 42)
    const along = luke.find(section => section.id === 'along')?.videos ?? []
    const positions = along.map(video => video.bookPositions[42])
    expect(positions).toEqual([...positions].sort((left, right) => left - right))
    expect(along.length).toBeGreaterThanOrEqual(5)
  })
})
