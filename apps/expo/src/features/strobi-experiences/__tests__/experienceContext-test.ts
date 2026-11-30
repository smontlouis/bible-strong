import { parseStudySurfaceContext } from '@bible-strong/ai-contract/contract'
import {
  parseConversationMetadata,
  parsePersistedMessage,
} from '~features/study-assistant/conversations'
import {
  awaitsVerse,
  chosenPassage,
  experienceOf,
  experienceReadingContext,
  type ExperiencePassage,
} from '../experienceContext'

const words = {
  title: 'Lectio Divina',
  lines: ['Prenons un verset lentement, mot à mot.', 'On part du verset du jour, ou d’un autre ?'],
  replies: [],
}
const romans: ExperiencePassage = {
  book: 45,
  chapter: 8,
  startVerse: 28,
  endVerse: 28,
  reference: 'Romains 8:28',
  version: 'LSG',
  text: 'Nous savons, du reste, que toutes choses concourent au bien…',
}

it('opens an experience with the active context the Worker reads', () => {
  const context = experienceReadingContext({ id: 'lectio-divina', language: 'fr', words })
  expect(context.kind).toBe('experience')
  expect(context.label).toBe('Lectio Divina')
  expect(context.opening).toBe(words.lines.join(' '))
  expect(context.activeContext).toEqual({
    kind: 'experience',
    resourceId: 'strobi-experiences',
    sectionId: 'lectio-divina',
    language: 'fr',
  })
  expect(parseStudySurfaceContext(context.activeContext)).toEqual(context.activeContext)
  // Without the active context (an older Worker), the text still says what the conversation is.
  expect(context.detail).toContain('Lectio Divina')
  expect(context.content).toContain('Prenons un verset lentement')
  expect(experienceOf(context)).toBe('lectio-divina')
  expect(awaitsVerse(context)).toBe(true)
  expect(chosenPassage(context)).toBeNull()
})

it('carries the chosen passage, its text and its version', () => {
  const context = experienceReadingContext({
    id: 'lectio-divina',
    language: 'fr',
    words,
    passage: romans,
  })
  expect(context.activeContext).toEqual({
    kind: 'experience',
    resourceId: 'strobi-experiences',
    sectionId: 'lectio-divina',
    language: 'fr',
    book: 45,
    chapter: 8,
    startVerse: 28,
    endVerse: 28,
    reference: 'Romains 8:28',
    bibleVersion: 'LSG',
  })
  expect(parseStudySurfaceContext(context.activeContext)).toEqual(context.activeContext)
  expect(context.bibleVersion).toBe('LSG')
  expect(context.key).toBe('experience:lectio-divina:45-8-28-28')
  expect(context.content).toContain(`Passage choisi (LSG) : ${romans.text} — Romains 8:28`)
  expect(awaitsVerse(context)).toBe(false)
  expect(chosenPassage(context)).toEqual({
    book: 45,
    chapter: 8,
    startVerse: 28,
    endVerse: 28,
    reference: 'Romains 8:28',
    version: 'LSG',
  })
})

it('writes the frame in English for an English reader, and offers the answers', () => {
  const context = experienceReadingContext({
    id: 'encouragement',
    language: 'en',
    words: {
      title: 'Encouragement',
      lines: ['What are you going through right now?'],
      replies: ['Weariness', 'Worry', 'Loneliness'],
    },
  })
  expect(context.activeContext?.language).toBe('en')
  expect(context.content).toContain(
    'Answers offered to the reader : Weariness / Worry / Loneliness'
  )
  expect(awaitsVerse(context)).toBe(false)
})

it('is kept by the conversation and its messages', () => {
  const context = experienceReadingContext({
    id: 'lectio-divina',
    language: 'fr',
    words,
    passage: romans,
  })
  expect(
    parseConversationMetadata('a', {
      schemaVersion: 1,
      title: 'Lectio Divina',
      createdAt: 1,
      updatedAt: 2,
      messageCount: 2,
      pinnedContext: context,
    }).pinnedContext
  ).toEqual(context)
  expect(
    parsePersistedMessage({
      id: 'q',
      role: 'user',
      text: 'Romains 8:28',
      state: 'complete',
      context,
      createdAt: 1,
    }).context
  ).toEqual(context)
})

it('recognises only its own experiences', () => {
  expect(experienceOf(null)).toBeNull()
  expect(
    experienceOf({
      key: 'x',
      kind: 'experience',
      label: 'x',
      detail: 'x',
      activeContext: { kind: 'experience', resourceId: 'strobi-experiences', sectionId: 'other' },
    })
  ).toBeNull()
  expect(
    experienceOf({
      key: 'x',
      kind: 'passage',
      label: 'x',
      detail: 'x',
      activeContext: { kind: 'passage', book: 1, chapter: 1 },
    })
  ).toBeNull()
})
