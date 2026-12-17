/**
 * @jest-environment jsdom
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { setup } from 'goober'
import React from 'react'
import { act, create, type ReactTestRenderer, type TestRendererOptions } from 'react-test-renderer'

import type { BookIntroductionDocument } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import {
  orderBookIntroductionEvents,
  type BookIntroductionView,
} from '~features/bookIntroduction/bookIntroductionView'
import type { ReaderIntent } from '../../readerIntent/types'
import BookIntroductionPage from '../BookIntroductionPage'

// Strobi's head is the app's avatar, drawn natively: the page only needs it to be there.
jest.mock('~features/lexique/strongEntityAvatars', () => ({
  getStrongEntityPlaceholderSource: (category: string) => ({ uri: `/assets/${category}-1.webp` }),
}))

jest.mock('~features/study-assistant/StrobiAvatar', () => ({
  __esModule: true,
  default: () => null,
}))
// The reader's video player is drawn over the page: the page only opens it.
jest.mock('../PassageMediaOverlay', () => ({
  __esModule: true,
  default: ({ mode }: { mode: string }) => mode,
}))
// The page scrolls the window here; in the web workspace an ancestor (domScroll).
const mockScrolled: unknown[] = []
const mockContainers: unknown[] = []
jest.mock('../domScroll', () => ({
  getDOMScrollTarget: (container: unknown) => {
    mockContainers.push(container)
    return 'scroll-target'
  },
  scrollDOMTo: (target: unknown, options: unknown) => void mockScrolled.push({ target, options }),
  addDOMScrollListener: () => () => {},
}))
import { ReaderIntentProvider } from '../useReaderIntent'

// The introductions the resource publishes, in French and in English (ADR-0121), with the
// transmission of each book joined to them as the publication joins it.
const workflow = path.join(
  __dirname,
  '../../../../../../resource-studio/workflows/book-introductions'
)
const readLines = (file: string) =>
  readFileSync(path.join(workflow, file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line))
const readDocuments = (language: 'fr' | 'en') => {
  const transmissions = new Map(
    readLines(`transmission/book-transmissions.${language}.jsonl`).map(
      (entry: { book: number; transmission: BookIntroductionDocument['transmission'] }) => [
        entry.book,
        entry.transmission,
      ]
    )
  )
  return readLines(`documents/book-introductions.${language}.jsonl`).map(
    (document: BookIntroductionDocument) => ({
      ...document,
      transmission: transmissions.get(document.book),
    })
  )
}
const documents = readDocuments('fr')
const englishDocuments = readDocuments('en')

const colors = {
  default: '#101b35',
  reverse: '#ffffff',
  border: '#e5e9f2',
  lightGrey: '#f4f7ff',
  tertiary: '#58657a',
  primary: '#5983f0',
  lightPrimary: '#e6edff',
  link: '#3f63cf',
}
const settings = {
  fontFamily: 'Literata',
  fontSizeScale: 0,
  theme: 'default',
  colors: { default: colors },
} as never

const labels = new Proxy({} as BookIntroductionView['labels'], {
  get: (_target, key) =>
    key === 'yearsLater'
      ? '{years} ans plus tard'
      : key === 'transmissionStatus'
        ? { received: 'reçu', disputed: 'discuté', absent: 'absent', read: 'à lire' }
        : `label:${String(key)}`,
})

const viewOf = (document: BookIntroductionDocument, chapters: number): BookIntroductionView => ({
  status: 'ready',
  labels,
  bookName: 'Jean',
  book: document.book,
  chapters,
  originalTitle: { title: 'Κατὰ Ἰωάννην', lang: 'grc', dir: 'ltr' },
  partLabel: 'Évangiles',
  colors: { ground: '#DFE9FF', ink: '#101B35', accent: '#5983F0' },
  hero: document.hero
    ? { picture: 'https://media.test/hero.webp', caption: document.hero.label }
    : null,
  document,
  people: document.people.map(person => ({ ...person, picture: null })),
  places: document.places.map(place => ({ ...place, picture: null })),
  events: orderBookIntroductionEvents(document.events, 'fr', () => null),
  writing: null,
  videos: [],
  quote: null,
  firstChapterLabel: 'Jean 1',
})

setup(React.createElement)

describe('the page of a Book introduction', () => {
  let renderer: ReactTestRenderer | undefined
  const intents: ReaderIntent[] = []

  beforeAll(() => {
    ;(
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
    ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
      observe() {}
      disconnect() {}
    }
  })

  afterEach(() => {
    act(() => renderer?.unmount())
    intents.length = 0
  })

  const render = (view: BookIntroductionView, options?: TestRendererOptions) =>
    act(() => {
      renderer = create(
        <ReaderIntentProvider
          tabId="tab"
          onReaderIntent={async message => {
            intents.push((message as unknown as { intent: ReaderIntent }).intent)
            return { status: 'done' }
          }}
          onPageSignal={() => {}}
        >
          <BookIntroductionPage settings={settings} view={view} />
        </ReaderIntentProvider>,
        options
      )
    })

  const text = () => JSON.stringify(renderer!.toJSON())

  it('draws every French introduction without failing', () => {
    expect(documents).toHaveLength(66)
    for (const document of documents) {
      render(viewOf(document, 21))
      expect(text()).toContain(document.lead.slice(0, 30).replace(/"/g, '\\"'))
    }
  })

  it('draws every English introduction without failing', () => {
    expect(englishDocuments).toHaveLength(66)
    for (const document of englishDocuments) {
      render(viewOf(document, 21))
      expect(text()).toContain(document.lead.slice(0, 30).replace(/"/g, '\\"'))
    }
  })

  it('draws the introduction of John: its outline, its timeline and its four questions', () => {
    const john = documents.find(document => document.book === 43)!
    render(viewOf(john, 21))
    const page = text()
    expect(page).toContain(john.who.short)
    expect(page).toContain(john.outline[0]!.title)
    expect(page).toContain('label:timeline')
    expect(page).toContain(john.events[0]!.title)
  })

  it('tells how the book came down to us: its oldest copy and its early witnesses', () => {
    const thirdJohn = documents.find(document => document.book === 64)!
    render(viewOf(thirdJohn, 1))
    const page = text()
    expect(page).toContain('label:transmission')
    expect(page).toContain('Codex Sinaiticus et Vaticanus')
    expect(page).toContain('Eusèbe de Césarée')
    expect(page).toContain('discuté')
    expect(documents.every(document => document.transmission)).toBe(true)
  })

  it('opens a chapter of its outline in the reading sheet and leads on to the first chapter', async () => {
    const john = documents.find(document => document.book === 43)!
    render(viewOf(john, 21))
    const buttons = renderer!.root.findAllByType('button')
    type Node = { children: (Node | string)[] }
    const textOf = (node: Node): string =>
      node.children.map(child => (typeof child === 'string' ? child : textOf(child))).join('')
    const outlineStage = buttons.find(button =>
      textOf(button as unknown as Node).includes(john.outline[1]!.title)
    )!
    await act(async () => outlineStage.props.onClick())
    expect(intents).toContainEqual({
      kind: 'open',
      origin: 'book-introduction',
      target: { kind: 'chapter-sheet', book: 43, chapter: john.outline[1]!.start.chapter },
    })
    // « Commencer » opens the first chapter, out of the introduction, and is not printed.
    const start = buttons.at(-1)!
    expect(start.props['data-print-hide']).toBe(true)
    await act(async () => start.props.onClick())
    expect(intents).toContainEqual({ kind: 'open-chapter', chapter: 1 })
    expect(intents).not.toContainEqual({ kind: 'next-chapter' })
  })

  it('opens at the top of what scrolls it, found from the page itself', () => {
    const john = documents.find(document => document.book === 43)!
    // An element with its tag, and a place on screen for the timeline's reading.
    class NodeMock {
      constructor(readonly tag: unknown) {}
      getBoundingClientRect() {
        return { top: 0 }
      }
    }
    const nodeOf = { createNodeMock: (element: { type: unknown }) => new NodeMock(element.type) }
    mockScrolled.length = 0
    mockContainers.length = 0
    render(viewOf(john, 21), nodeOf)
    expect(mockScrolled).toEqual([{ target: 'scroll-target', options: { top: 0 } }])
    // The page's own element, for the scroll to the top and the pressed target alike.
    expect(mockContainers).toEqual([{ tag: 'article' }, { tag: 'article' }])

    mockContainers.length = 0
    render({ status: 'failed', labels, bookName: 'Jean', book: 43 }, nodeOf)
    expect(mockContainers).toEqual([{ tag: 'div' }])
  })

  it('shows its painting at once, the others when they come near', () => {
    const john = documents.find(document => document.book === 43)!
    render(viewOf(john, 21))
    const images = renderer!.root.findAllByType('img')
    expect(images[0]!.props.src).toBe('https://media.test/hero.webp')
    expect(images[0]!.props.loading).toBe('eager')
  })

  it('shows the clay figure of a place without a portrait, in a square like the others', () => {
    const john = documents.find(document => document.book === 43)!
    render(viewOf(john, 21))
    const placeImages = renderer!.root
      .findAllByType('img')
      .filter(image => image.props.src === '/assets/place-1.webp')
    expect(placeImages).toHaveLength(john.places.length)
  })

  it('shows a man\u2019s clay figure for a person without a portrait', () => {
    const john = documents.find(document => document.book === 43)!
    render(viewOf(john, 21))
    const personImages = renderer!.root
      .findAllByType('img')
      .filter(image => image.props.src === '/assets/person-1.webp')
    expect(personImages).toHaveLength(john.people.length)
  })

  it('offers to read a failed introduction again, and to start the book anyway', async () => {
    render({ status: 'failed', labels, bookName: 'Jean', book: 43 })
    const buttons = renderer!.root.findAllByType('button')
    expect(buttons.map(button => button.props.children)).toEqual(['label:retry', 'label:start'])
    await act(async () => buttons[0]!.props.onClick())
    expect(intents).toEqual([{ kind: 'retry-book-introduction' }])
    await act(async () => buttons[1]!.props.onClick())
    expect(intents).toContainEqual({ kind: 'open-chapter', chapter: 1 })

    render({ status: 'missing', labels, bookName: 'Jean', book: 43 })
    expect(renderer!.root.findAllByType('button').map(button => button.props.children)).toEqual([
      'label:start',
    ])
  })

  it('keeps the year in view within the events of the book shown', () => {
    const observers: ((entries: unknown[]) => void)[] = []
    const previous = (globalThis as unknown as { IntersectionObserver: unknown })
      .IntersectionObserver
    ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
      constructor(callback: (entries: unknown[]) => void) {
        observers.push(callback)
      }
      observe() {}
      disconnect() {}
    }
    try {
      const byEvents = [...documents].sort((a, b) => b.events.length - a.events.length)
      const many = byEvents[0]!
      const few = byEvents.find(document => document.events.length === 2)!
      // The events are elements the observer watches, all of them past the middle of the screen:
      // the head shows the last one.
      render(viewOf(many, 21), {
        createNodeMock: () => ({ getBoundingClientRect: () => ({ top: -1 }) }),
      })
      act(() => observers.at(-1)!([]))
      // The reader moves on to a book with fewer events, the page kept as it was.
      act(() =>
        renderer!.update(
          <ReaderIntentProvider
            tabId="tab"
            onReaderIntent={async () => ({ status: 'done' })}
            onPageSignal={() => {}}
          >
            <BookIntroductionPage settings={settings} view={viewOf(few, 21)} />
          </ReaderIntentProvider>
        )
      )
      const view = viewOf(few, 21)
      const lastEvent = view.status === 'ready' ? view.events.at(-1)! : undefined
      expect(text()).toContain(lastEvent!.title.replace(/"/g, '\\"'))
    } finally {
      ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = previous
    }
  })

  it('names the genre of the book and opens its page', async () => {
    const romans = documents.find(document => document.book === 45)!
    expect(romans.genre?.name).toBe('Lettre de Paul')
    render(viewOf(romans, 16))
    const genreChip = renderer!.root
      .findAll(node => node.type === 'span' && node.props.role === 'button')
      .find(node => [node.props.children].flat().includes('Lettre de Paul'))!
    await act(async () => genreChip.props.onClick())
    expect(intents).toContainEqual({
      kind: 'open',
      origin: 'book-introduction',
      target: { kind: 'book-genre', book: 45 },
    })

    // The keyboard reaches it too, without opening what holds it.
    intents.length = 0
    expect(genreChip.props.tabIndex).toBe(0)
    const keyEvent = { key: 'Enter', preventDefault: jest.fn(), stopPropagation: jest.fn() }
    await act(async () => genreChip.props.onKeyDown(keyEvent))
    expect(keyEvent.stopPropagation).toHaveBeenCalled()
    expect(intents).toEqual([
      { kind: 'open', origin: 'book-introduction', target: { kind: 'book-genre', book: 45 } },
    ])
  })

  it('lets « Pour méditer » open Strobi only for whoever sees the assistant', async () => {
    const mark = documents.find(document => document.book === 41)!
    expect(mark.reflection).toBeTruthy()
    type Node = { children: (Node | string)[] }
    const textOf = (node: Node): string =>
      node.children.map(child => (typeof child === 'string' ? child : textOf(child))).join('')
    const reflectionButton = () =>
      renderer!.root
        .findAllByType('button')
        .find(button => textOf(button as unknown as Node).includes(mark.reflection!))

    render(viewOf(mark, 16))
    expect(reflectionButton()).toBeUndefined()

    const view = viewOf(mark, 16)
    render(view.status === 'ready' ? { ...view, askStrobi: true } : view)
    // An invitation to talk is not printed.
    expect(reflectionButton()!.props['data-print-hide']).toBe(true)
    await act(async () => reflectionButton()!.props.onClick())
    expect(intents).toContainEqual({ kind: 'ask-book-reflection' })
  })
})
