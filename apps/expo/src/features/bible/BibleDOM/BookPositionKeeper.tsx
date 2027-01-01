import { Component, type RefObject } from 'react'
import { findPageVerse, findPageVerses } from './biblePage'
import type { BookGeometry } from './bookPages'
import { getDOMScrollTarget, getDOMScrollTop, getDOMViewportTop, scrollDOMTo } from './domScroll'
import { findReadingAnchor } from './readingAnchor'

type BookPositionKeeperProps = {
  /** The page reads two pages at a time (reading mode). */
  bookMode: boolean
  /** The chapter on the pages. */
  contentKey: string
  /** What moves its text (font, size, spacing, margins): the pages are laid out again. */
  layoutKey: string
  geometry: BookGeometry
  readingLine: number
  containerRef: RefObject<HTMLElement | null>
  /** Opens the spread that holds this verse (its element id), once the pages are laid out. */
  onOpenAt: (verseId: string) => void
}

/** The first verse of the spread on screen: the first one whose column is in the window. */
const findSpreadVerse = (
  container: HTMLElement | null,
  { paddingLeft, columnWidth, gap, pages }: BookGeometry
) =>
  findPageVerses(container).find(element => {
    const { left } = element.getBoundingClientRect()
    return left >= paddingLeft - 1 && left < paddingLeft + pages * columnWidth + (pages - 1) * gap
  })

/**
 * Keeps the reader on the same verse between scrolling and reading mode: entering opens the spread
 * that holds the verse at the top of the screen, leaving scrolls the first verse of the spread to
 * the top. A change of font, size or margins in reading mode opens the spread that holds the verse
 * the spread on screen started with. It measures in the instant before the page changes layout, as
 * ReadingPositionKeeper does.
 */
export default class BookPositionKeeper extends Component<BookPositionKeeperProps> {
  private kept: string | null = null

  getSnapshotBeforeUpdate(previous: BookPositionKeeperProps) {
    const { bookMode, readingLine, containerRef } = this.props
    if (this.relaidOut(previous)) {
      this.kept = findSpreadVerse(containerRef.current, previous.geometry)?.id ?? null
      return null
    }
    if (previous.bookMode === bookMode) return null
    if (bookMode) {
      const top = getDOMViewportTop(getDOMScrollTarget(containerRef.current))
      const anchor = findReadingAnchor(findPageVerses(containerRef.current), top + readingLine)
      this.kept = anchor ? `verset-${anchor.verse}` : null
    } else this.kept = findSpreadVerse(containerRef.current, previous.geometry)?.id ?? null
    return null
  }

  /** The same chapter's pages, laid out again by a setting. */
  private relaidOut(previous: BookPositionKeeperProps) {
    const { bookMode, contentKey, layoutKey } = this.props
    return (
      bookMode &&
      previous.bookMode &&
      previous.contentKey === contentKey &&
      previous.layoutKey !== layoutKey
    )
  }

  componentDidUpdate(previous: BookPositionKeeperProps) {
    const { bookMode, readingLine, containerRef, onOpenAt } = this.props
    if (this.relaidOut(previous)) {
      const kept = this.kept
      this.kept = null
      if (kept) onOpenAt(kept)
      return
    }
    if (previous.bookMode === bookMode) return
    const container = containerRef.current
    // The pages stand at the top of the page: nothing scrolls in reading mode.
    if (bookMode && container) scrollDOMTo(getDOMScrollTarget(container), { top: 0 })
    if (!this.kept) return
    const element = findPageVerse(container, this.kept)
    this.kept = null
    if (!element || !container) return
    if (bookMode) {
      // The page may still change width as reading mode starts: the pages place it when they settle.
      onOpenAt(element.id)
      return
    }
    const target = getDOMScrollTarget(container)
    scrollDOMTo(target, {
      top:
        getDOMScrollTop(target) +
        element.getBoundingClientRect().top -
        getDOMViewportTop(target) -
        readingLine,
    })
  }

  render() {
    return null
  }
}
