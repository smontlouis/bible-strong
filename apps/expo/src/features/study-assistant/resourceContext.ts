import i18n from '~i18n'
import type { ReadingContext } from './conversations'
import type { StudySurfaceContext } from '@bible-strong/ai-contract/contract'
import verseToReference from '~helpers/verseToReference'
import { parseCommentaryResourceParams } from '~features/commentaries/commentaryResourceParams'
const context = (
  kind: ReadingContext['kind'],
  label: string,
  details: string[],
  activeContext?: StudySurfaceContext
): ReadingContext => ({
  kind,
  label: label.slice(0, 450),
  detail: details.filter(Boolean).join(' · ').slice(0, 500),
  key: JSON.stringify([kind, ...details]).slice(0, 990),
  ...(activeContext ? { activeContext } : {}),
})
export function commentaryContext(
  data: {
    projectionId?: string
    book?: string | number
    chapter?: string | number
    sectionId?: string
  },
  section?: { id: string; rangeStartVerse: number; rangeEndVerse: number }
): ReadingContext | null {
  const parsed = parseCommentaryResourceParams({
    projectionId: data.projectionId,
    book: String(data.book ?? ''),
    chapter: String(data.chapter ?? ''),
  })
  if (!parsed || parsed.book > 66 || parsed.chapter > 150) return null
  const reference = verseToReference({
    bookNum: parsed.book,
    chapterNum: parsed.chapter,
    verses:
      section && section.rangeStartVerse > 0
        ? Array.from(
            { length: Math.min(176, section.rangeEndVerse - section.rangeStartVerse + 1) },
            (_, i) => section.rangeStartVerse + i
          )
        : undefined,
  })
  return context(
    'commentary',
    `${parsed.entry.author} · ${reference}`,
    [
      `Commentaire ouvert : ${parsed.entry.title}`,
      `Auteur : ${parsed.entry.author}`,
      reference,
      `resourceId=${parsed.projection.resourceId}; langue=${parsed.projection.language}`,
      data.sectionId ? `sectionId=${data.sectionId}` : '',
      "Texte non fourni : consulter cet auteur avant de l'expliquer ; ne pas substituer un autre commentaire.",
    ],
    {
      kind: 'commentary',
      resourceId: parsed.projection.resourceId,
      language: parsed.projection.language,
      book: parsed.book,
      chapter: parsed.chapter,
      ...(section ? { startVerse: section.rangeStartVerse, endVerse: section.rangeEndVerse } : {}),
      ...(data.sectionId ? { sectionId: data.sectionId } : {}),
    }
  )
}
export function dictionaryContext(data: {
  word?: string
  work?: string
  dictionaryTitle?: string
  entryId?: number
  language?: string
}): ReadingContext | null {
  if (!data.word?.trim()) return null
  const title = data.dictionaryTitle || data.work || i18n.t('Dictionnaire')
  return context(
    'dictionary',
    `${data.word} · ${title}`,
    [
      `Article ouvert : ${data.word}`,
      `Dictionnaire : ${title}`,
      data.work ? `work=${data.work}` : '',
      data.entryId ? `entryId=${data.entryId}` : '',
      data.language ? `langue=${data.language}` : '',
      "Texte non fourni : lire cet article avant de l'expliquer.",
    ],
    {
      kind: 'dictionary',
      ...(data.work ? { work: data.work } : {}),
      ...(data.entryId ? { entryId: data.entryId } : {}),
      ...(data.language === 'fr' || data.language === 'en' ? { language: data.language } : {}),
    }
  )
}
export function naveContext(data: {
  name?: string
  name_lower?: string
  language?: string
}): ReadingContext | null {
  if (!data.name && !data.name_lower) return null
  return context(
    'nave',
    `${data.name || data.name_lower} · Nave`,
    [
      `Thème Nave ouvert : ${data.name || data.name_lower}`,
      data.name_lower ? `normalizedName=${data.name_lower}` : '',
      data.language ? `langue=${data.language}` : '',
      "Texte non fourni : lire ce thème avant d'expliquer ses références.",
    ],
    {
      kind: 'nave',
      ...(data.name_lower ? { normalizedName: data.name_lower } : {}),
      ...(data.language === 'fr' || data.language === 'en' ? { language: data.language } : {}),
    }
  )
}
export function pickReadingContext({
  panelOpen,
  reader,
  panel,
  location,
  interaction,
}: {
  panelOpen: boolean
  reader: ReadingContext | null
  panel: ReadingContext | null
  location: string
  interaction: { location: string; surface: 'reader' | 'panel' } | null
}): ReadingContext | null {
  if (!panelOpen) return reader
  return interaction?.location === location && interaction.surface === 'reader' ? reader : panel
}

export function bibleContext(tab: import('~state/tabs').BibleTab): ReadingContext {
  const data = tab.data,
    keys = Object.keys(data.selectedVerses || {})
  // On a Book introduction the reader is in the book, before any chapter (ADR-0121).
  const isIntroduction = data.bookIntro === true && data.selectedBook.Numero <= 66
  const label = keys.length
    ? verseToReference(keys)
    : isIntroduction
      ? `${i18n.t(data.selectedBook.Nom)} · ${i18n.t('bookIntroduction.title')}`
      : verseToReference({
          bookNum: data.selectedBook.Numero,
          chapterNum: data.selectedChapter,
          verses: data.focusVerses,
        })
  const detail = `${label} · ${data.selectedVersion}`.slice(0, 500)
  // The selected verses of the open chapter are the passage in focus (and the reader's notes on
  // them go in full with the question, ADR-0114).
  const selected = keys.flatMap(key => {
    const [book, chapter, verse] = key.split('-').map(Number)
    return book === data.selectedBook.Numero && chapter === data.selectedChapter && verse >= 1
      ? [verse]
      : []
  })
  const selectedRange = selected.length
    ? { startVerse: Math.min(...selected), endVerse: Math.max(...selected) }
    : {}
  return {
    key: `${tab.id}:${detail}`,
    label: label.slice(0, 450),
    detail,
    kind: 'passage',
    bibleVersion: data.selectedVersion,
    activeContext: {
      kind: 'passage',
      bibleVersion: data.selectedVersion,
      book: data.selectedBook.Numero,
      ...(isIntroduction ? {} : { chapter: data.selectedChapter, ...selectedRange }),
    },
  }
}

export function commentaryCollectionContext(
  verse: string,
  projections: string[] = []
): ReadingContext | null {
  if (!/^\d+-\d+-\d+$/.test(verse)) return null
  const [book, chapter, number] = verse.split('-').map(Number)
  if (book < 1 || book > 66 || chapter < 1 || chapter > 150 || number < 1 || number > 176)
    return null
  const reference = verseToReference({ bookNum: book, chapterNum: chapter, verses: [number] })
  const authors = projections.flatMap(projectionId => {
    const parsed = parseCommentaryResourceParams({
      projectionId,
      book: String(book),
      chapter: String(chapter),
    })
    return parsed ? [`${parsed.entry.author} (${projectionId})`] : []
  })
  return context(
    'commentary',
    `${i18n.t('Commentaires')} · ${reference}`,
    [
      `Liste de commentaires ouverte : ${reference}`,
      authors.join(', '),
      "Aucun auteur unique sélectionné. Préciser l'auteur si nécessaire ; les textes ne sont pas fournis.",
    ],
    { kind: 'commentary', book, chapter }
  )
}

/** A Strong word: what the reader opened, its code and where it was met. */
export const wordContext = (
  word?: string,
  reference?: string,
  version?: string,
  location?: string
): ReadingContext | null => {
  if (!word && !reference) return null
  const label = [word, reference].filter(Boolean).join(' · ')
  const detail = [label, location, version].filter(Boolean).join(' · ').slice(0, 500)
  return {
    key: detail,
    label: label.slice(0, 500),
    detail,
    kind: 'word',
    ...(version ? { bibleVersion: version } : {}),
    activeContext: {
      kind: 'word',
      ...(version ? { bibleVersion: version } : {}),
      ...(reference ? { reference } : {}),
    },
  }
}

const verseKey = /^(\d+)-(\d+)-(\d+)$/
const bibleVersionPattern = /^[A-Za-z0-9_-]{1,40}$/

/**
 * Verses shown outside the reader (versions compared, the resources of a passage, the verse of
 * the day): their reference, and what the screen does with them.
 */
export function passageContext({
  verses,
  version,
  surface,
}: {
  /** Verse keys, `book-chapter-verse`. */
  verses: string[]
  version?: string
  /** What the screen shows, such as « Comparaison des versions ». */
  surface: string
}): ReadingContext | null {
  const parsed = verses.flatMap(key => {
    const match = verseKey.exec(key)
    if (!match) return []
    const [book, chapter, verse] = match.slice(1).map(Number)
    return book >= 1 && book <= 66 && chapter >= 1 && chapter <= 150 && verse >= 1 && verse <= 176
      ? [{ key, book, chapter, verse }]
      : []
  })
  if (!parsed.length) return null
  const { book, chapter } = parsed[0]
  const inChapter = parsed.filter(item => item.book === book && item.chapter === chapter)
  const numbers = inChapter.map(item => item.verse)
  const reference = verseToReference(parsed.map(item => item.key))
  const bibleVersion = version && bibleVersionPattern.test(version) ? version : undefined
  return {
    ...context('passage', reference, [`${surface} : ${reference}`, bibleVersion || ''], {
      kind: 'passage',
      ...(bibleVersion ? { bibleVersion } : {}),
      book,
      chapter,
      startVerse: Math.min(...numbers),
      endVerse: Math.max(...numbers),
    }),
    ...(bibleVersion ? { bibleVersion } : {}),
  }
}

/** A whole book seen through one of its outlines, such as its pericopes. */
export function bookContext({
  book,
  bookName,
  version,
  surface,
}: {
  book: number
  bookName: string
  version?: string
  surface: string
}): ReadingContext | null {
  if (!Number.isInteger(book) || book < 1 || book > 66) return null
  const bibleVersion = version && bibleVersionPattern.test(version) ? version : undefined
  return {
    ...context(
      'passage',
      `${surface} · ${bookName}`,
      [`${surface} : ${bookName}`, bibleVersion || ''],
      {
        kind: 'passage',
        ...(bibleVersion ? { bibleVersion } : {}),
        book,
      }
    ),
    ...(bibleVersion ? { bibleVersion } : {}),
  }
}

/** The timeline itself, before any event is opened. */
export function timelineStageContext(language: string): ReadingContext {
  return context('timeline', i18n.t('tabs.timeline'), [
    'Frise chronologique ouverte, aucun événement sélectionné',
    `langue=${language}`,
  ])
}
