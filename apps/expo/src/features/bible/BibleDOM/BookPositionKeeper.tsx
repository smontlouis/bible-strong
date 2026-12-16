import { Component, type RefObject } from 'react'
import { BOOK_GUTTER, type BookGeometry } from './bookPages'
import { getDOMScrollTarget, getDOMScrollTop, scrollDOMTo } from './domScroll'
import { findReadingAnchor } from './readingAnchor'

type BookPositionKeeperProps = {
  /** The page reads two pages at a time (reading mode). */
  bookMode: boolean
  geometry: BookGeometry
  readingLine: number
  containerRef: RefObject<HTMLElement | null>
  /** Opens the spread that holds a verse, when the pages come. */
  onSpread: (spread: number) => void
}

const getRenderedVerses = () => [...document.querySelectorAll<HTMLElement>('[id^="verset-"]')]

/** The first verse of the spread on screen: the first one whose column is in the window. */
const findSpreadVerse = ({ paddingLeft, columnWidth }: BookGeometry) =>
  getRenderedVerses().find(element => {
    const { left } = element.getBoundingClientRect()
    return left >= paddingLeft - 1 && left < paddingLeft + 2 * columnWidth + BOOK_GUTTER
  })

/**
 * Keeps the reader on the same verse between scrolling and reading mode: entering opens the spread
 * that holds the verse at the top of the screen, leaving scrolls the first verse of the spread to
 * the top. It measures in the instant before the page changes layout, as ReadingPositionKeeper does.
 */
export default class BookPositionKeeper extends Component<BookPositionKeeperProps> {
  private kept: string | null = null

  getSnapshotBeforeUpdate(previous: BookPositionKeeperProps) {
    const { bookMode, readingLine } = this.props
    if (previous.bookMode === bookMode) return null
    if (bookMode) {
      const anchor = findReadingAnchor(getRenderedVerses(), readingLine)
      this.kept = anchor ? `verset-${anchor.verse}` : null
    } else this.kept = findSpreadVerse(previous.geometry)?.id ?? null
    return null
  }

  componentDidUpdate(previous: BookPositionKeeperProps) {
    const { bookMode, geometry, readingLine, containerRef, onSpread } = this.props
    if (previous.bookMode === bookMode) return
    const container = containerRef.current
    // The pages stand at the top of the page: nothing scrolls in reading mode.
    if (bookMode && container) scrollDOMTo(getDOMScrollTarget(container), { top: 0 })
    if (!this.kept) return
    const element = document.getElementById(this.kept)
    this.kept = null
    if (!element || !container) return
    if (bookMode) {
      const column = Math.round(
        (element.getBoundingClientRect().left -
          container.getBoundingClientRect().left -
          geometry.paddingLeft) /
          (geometry.columnWidth + BOOK_GUTTER)
      )
      onSpread(Math.max(0, Math.floor(column / 2)))
      return
    }
    const target = getDOMScrollTarget(container)
    scrollDOMTo(target, {
      top: getDOMScrollTop(target) + element.getBoundingClientRect().top - readingLine,
    })
  }

  render() {
    return null
  }
}
