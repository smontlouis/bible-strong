/**
 * @jest-environment jsdom
 */
import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'

import type { Verse } from '~common/types'
import ChapterReadingTracker from '../ChapterReadingTracker'
import type { ReadingDebugFeed } from '../readingDebug'
import { ReaderIntentProvider } from '../useReaderIntent'

// react-test-renderer has no portal: the panel is drawn in place.
jest.mock('react-dom', () => ({ createPortal: (children: unknown) => children }))

type Observed = { element: Element; callback: IntersectionObserverCallback }
let observed: Observed[] = []
let observerOptions: IntersectionObserverInit | undefined

class FakeIntersectionObserver {
  constructor(
    private callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit
  ) {
    observerOptions = options
  }
  observe(element: Element) {
    observed.push({ element, callback: this.callback })
  }
  disconnect() {
    observed = observed.filter(entry => entry.callback !== this.callback)
  }
}

const verse = (book: number, chapter: number, number: number, text: string) =>
  ({ Livre: book, Chapitre: chapter, Verset: number, Texte: text }) as unknown as Verse

// Two verses of 5 words.
const john3 = [
  verse(43, 3, 1, 'un deux trois quatre cinq'),
  verse(43, 3, 2, 'six sept huit neuf dix'),
]
const john4 = [verse(43, 4, 1, 'un deux trois quatre cinq')]

const renderVerses = (verses: Verse[]) => {
  document.body.innerHTML = verses.map(v => `<span id="verset-${v.Verset}"></span>`).join('')
}

const setVisible = (verses: number[], isIntersecting: boolean) =>
  act(() => {
    const callbacks = new Set(observed.map(entry => entry.callback))
    callbacks.forEach(callback =>
      callback(
        observed
          .filter(entry => verses.includes(Number(entry.element.id.slice('verset-'.length))))
          .map(entry => ({ target: entry.element, isIntersecting }) as IntersectionObserverEntry),
        {} as IntersectionObserver
      )
    )
  })

describe('ChapterReadingTracker', () => {
  let renderer: ReactTestRenderer
  const onPageSignal = jest.fn()
  const tracker = (verses: Verse[], chapter: number, isActive = true, debug?: ReadingDebugFeed) => (
    <ReaderIntentProvider tabId="tab" onReaderIntent={jest.fn()} onPageSignal={onPageSignal}>
      <ChapterReadingTracker
        verses={verses}
        book={43}
        chapter={chapter}
        version="LSG"
        readingLine={120}
        isActive={isActive}
        isDisabled={false}
        debug={debug}
      />
    </ReaderIntentProvider>
  )

  beforeAll(() => {
    ;(
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    jest.useFakeTimers()
    observed = []
    onPageSignal.mockClear()
    ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver =
      FakeIntersectionObserver
  })

  afterEach(() => {
    act(() => renderer?.unmount())
    jest.useRealTimers()
  })

  const mount = (verses: Verse[], chapter: number, isActive = true) => {
    renderVerses(verses)
    act(() => {
      renderer = create(tracker(verses, chapter, isActive))
    })
    act(() => {
      jest.advanceTimersToNextTimer() // the frame that observes the verses
    })
  }

  it('sends one visit, for the chapter it measured, when the reader moves on', () => {
    mount(john3, 3)
    expect(observerOptions?.rootMargin).toBe('-120px 0px -25% 0px')
    setVisible([1, 2], true)
    act(() => {
      jest.advanceTimersByTime(6000)
    })
    expect(onPageSignal).not.toHaveBeenCalled()

    renderVerses(john4)
    act(() => renderer.update(tracker(john4, 4)))

    expect(onPageSignal).toHaveBeenCalledTimes(1)
    expect(onPageSignal).toHaveBeenCalledWith({
      kind: 'reading',
      book: 43,
      chapter: 3,
      words: 10,
      covered: [
        [1, 5],
        [2, 5],
      ],
      seconds: 6,
    })
  })

  it('stops counting once the reader is idle, and sends when the reader leaves', () => {
    mount(john3, 3)
    setVisible([1], true)
    act(() => {
      jest.advanceTimersByTime(5 * 60 * 1000)
    })
    act(() => renderer.update(tracker(john3, 3, false)))
    // Three checkpoints of 30 s, then nothing: the reader went idle after 90 s.
    expect(onPageSignal.mock.calls.map(([signal]) => signal.seconds)).toEqual([30, 30, 30])
  })

  it('sends a checkpoint every 30 seconds of reading, so a page destroyed loses little', () => {
    mount(john3, 3)
    setVisible([1, 2], true)
    act(() => {
      jest.advanceTimersByTime(30 * 1000)
    })
    expect(onPageSignal).toHaveBeenCalledTimes(1)
    expect(onPageSignal).toHaveBeenLastCalledWith({
      kind: 'reading',
      book: 43,
      chapter: 3,
      words: 10,
      covered: [
        [1, 5],
        [2, 5],
      ],
      seconds: 30,
      checkpoint: true,
    })
    act(() => {
      jest.advanceTimersByTime(3000)
    })
    act(() => renderer.update(tracker(john3, 3, false)))
    expect(onPageSignal).toHaveBeenCalledTimes(2)
    expect(onPageSignal).toHaveBeenLastCalledWith(
      expect.objectContaining({ chapter: 3, seconds: 3 })
    )
    expect(onPageSignal.mock.calls[1][0]).not.toHaveProperty('checkpoint')
  })

  it('measures nothing while the reader is not in front', () => {
    mount(john3, 3, false)
    expect(observed).toHaveLength(0)
    act(() => {
      jest.advanceTimersByTime(60 * 1000)
    })
    act(() => renderer.unmount())
    expect(onPageSignal).not.toHaveBeenCalled()
  })

  it('draws the counts in debug, and switching it does not restart the visit', () => {
    mount(john3, 3)
    expect(renderer.toJSON()).toBeNull()
    setVisible([1], true)
    act(() => {
      jest.advanceTimersByTime(2000)
    })
    act(() => renderer.update(tracker(john3, 3, true, {})))
    act(() => {
      jest.advanceTimersByTime(1000)
    })
    const text = JSON.stringify(renderer.toJSON())
    expect(text).toContain('actif')
    expect(onPageSignal).not.toHaveBeenCalled()

    act(() => {
      jest.advanceTimersByTime(3000)
    })
    act(() => renderer.update(tracker(john3, 3, false, {})))
    expect(onPageSignal).toHaveBeenCalledTimes(1)
    expect(onPageSignal).toHaveBeenCalledWith(expect.objectContaining({ seconds: 6 }))
    expect(JSON.stringify(renderer.toJSON())).toContain('Pas de mesure')
  })
})
