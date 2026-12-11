/**
 * @jest-environment jsdom
 */
import { setup } from 'goober'
import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'

import { TranslationsProvider, type BibleDOMTranslations } from '../TranslationsContext'
import { ReaderIntentProvider } from '../useReaderIntent'
import Verse from '../Verse'

// Only the text of the verse is looked at: what surrounds it is left out.
// Marked « use dom » though they export helpers, which Jest's transform refuses.
jest.mock('../disabledStyles', () => ({ getDisabledStyles: () => ({}) }))
jest.mock('../AnnotationMode/selectionUtils', () => ({
  TEXT_SELECTION_COLOR: 'rgba(0, 122, 255, 0.18)',
  TEXT_SELECTION_RADIUS: '4px',
}))
jest.mock('../VersionAnnotationIndicator', () => ({ __esModule: true, default: () => null }))
jest.mock('../BookmarkIcon', () => ({ __esModule: true, default: () => null }))
jest.mock('../RelationsCount', () => ({ __esModule: true, default: () => null }))
jest.mock('../RelationsText', () => ({ __esModule: true, default: () => null }))
jest.mock('../TagsIndicator', () => ({ __esModule: true, default: () => null }))
jest.mock('../StructuredInterlinearVerse', () => ({ __esModule: true, default: () => null }))
jest.mock('../ReverseInterlinearVerse', () => ({ __esModule: true, default: () => null }))
jest.mock('../VerseTags', () => ({ __esModule: true, default: () => null }))
jest.mock('../PassageMediaThumbnails', () => ({ __esModule: true, default: () => null }))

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
  lineHeight: 'normal',
  textDisplay: 'inline',
  theme: 'default',
  colors: { default: colors },
} as never

setup(React.createElement)

// The text of a verse says its version's language, so a screen reader in a French app reads the
// KJV in English (#609); the page keeps the app's language for everything else.
describe('the language of a verse text', () => {
  let renderer: ReactTestRenderer | undefined

  beforeAll(() => {
    ;(
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
  })

  afterEach(() => act(() => renderer?.unmount()))

  const verseTextOf = (version: string) => {
    const translations = {
      textLanguages: { KJV: 'en', LSG: 'fr' },
    } as unknown as BibleDOMTranslations
    act(() => {
      renderer = create(
        <ReaderIntentProvider
          tabId="tab"
          onReaderIntent={async () => ({ status: 'done' })}
          onPageSignal={() => {}}
        >
          <TranslationsProvider translations={translations}>
            <Verse
              verse={{ Livre: 43, Chapitre: 3, Verset: 16, Texte: 'For God so loved the world' }}
              version={version}
              settings={settings}
              isSelectionMode={undefined}
              isSelected={false}
              isVerseToScroll={false}
              isHebreu={false}
              selectedCode={null}
              tag={undefined}
              passageMediaGallerySections={[]}
            />
          </TranslationsProvider>
        </ReaderIntentProvider>
      )
    })
    return renderer!.root.find(node => node.props['data-verse-text'] === true)
  }

  it('is the version’s own language', () => {
    expect(verseTextOf('KJV').props.lang).toBe('en')
    expect(verseTextOf('LSG').props.lang).toBe('fr')
  })

  it('is left to the page for a version without one', () => {
    expect(verseTextOf('BHG').props.lang).toBeUndefined()
  })
})
