import React, { useEffect } from 'react'
import { act, create } from 'react-test-renderer'
import type { StudyRequest } from '@bible-strong/ai-contract/contract'
import {
  useAssistantSession,
  type AssistantSession,
} from '~features/study-assistant/useAssistantSession'
import { experienceReadingContext } from '../experienceContext'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const mockAsk = jest.fn(async (_input: StudyRequest) => {})
jest.mock('~features/study-assistant/conversationRepository', () => ({
  observeConversationIndex: (_account: string, next: (remote: unknown[]) => void) => {
    next([])
    return () => {}
  },
  observeConversation: () => () => {},
  saveConversation: async () => {},
  deleteConversation: async () => {},
  renameConversation: async () => {},
  pinConversationContext: async () => {},
}))
jest.mock('~features/study-assistant/aiConsent', () => ({
  useAiConsent: () => ({ status: 'granted', accept: async () => {}, withdraw: async () => {} }),
}))
jest.mock('~features/study-assistant/client', () => ({
  askAssistant: (input: StudyRequest) => mockAsk(input),
  compactAssistant: async () => '',
  captureAssistantPreferences: () => ({}),
}))
jest.mock('~features/study-assistant/assistantConfig', () => ({ assistantAvailable: true }))
jest.mock('~helpers/firebaseAuthRuntime', () => ({
  getCurrentAuthUser: () => ({ uid: 'reader' }),
}))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

let session!: AssistantSession
function Assistant() {
  const value = useAssistantSession({
    account: 'reader',
    signedIn: true,
    liveContext: null,
    onAction: () => {},
  })
  useEffect(() => {
    session = value
  })
  return null
}

const words = {
  title: 'Lectio Divina',
  lines: ['Prenons un verset lentement, mot à mot.', 'On part du verset du jour, ou d’un autre ?'],
  replies: [],
}

it('opens on the experience, sends nothing, then asks the answer with the chosen verse', async () => {
  await act(async () => {
    create(<Assistant />)
  })
  const opening = experienceReadingContext({ id: 'lectio-divina', language: 'fr', words })
  await act(async () => {
    expect(session.startPinnedThread(opening, 'Lectio Divina')).toBe(true)
  })
  // The opening is the app's: no request, nothing in the conversation.
  expect(mockAsk).not.toHaveBeenCalled()
  expect(session.current.messages).toEqual([])
  expect(session.current.title).toBe('Lectio Divina')
  expect(session.pinnedContext?.opening).toBe(words.lines.join(' '))

  const chosen = experienceReadingContext({
    id: 'lectio-divina',
    language: 'fr',
    words,
    passage: {
      book: 45,
      chapter: 8,
      startVerse: 28,
      endVerse: 28,
      reference: 'Romains 8:28',
      version: 'LSG',
      text: 'Nous savons…',
    },
  })
  await act(async () => session.answerOpening('Romains 8:28', chosen))
  expect(mockAsk).toHaveBeenCalledTimes(1)
  const request = mockAsk.mock.calls[0][0]
  expect(request.question).toBe('Romains 8:28')
  expect(request.activeContext).toMatchObject({
    kind: 'experience',
    sectionId: 'lectio-divina',
    book: 45,
    chapter: 8,
  })
  expect(request.readingContext).toContain('Nous savons…')
  // The conversation keeps the experience's name, and its pin now holds the verse.
  expect(session.current.title).toBe('Lectio Divina')
  expect(session.pinnedContext).toEqual(chosen)
  expect(session.current.messages[0]).toMatchObject({ role: 'user', text: 'Romains 8:28' })

  // Answered once, the opening takes no second answer.
  await act(async () => session.answerOpening('Jean 15:5', chosen))
  expect(mockAsk).toHaveBeenCalledTimes(1)
})
