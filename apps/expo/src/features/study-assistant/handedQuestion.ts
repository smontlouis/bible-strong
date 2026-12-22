import { useEffect, useEffectEvent } from 'react'
import { atom, getDefaultStore } from 'jotai'
import { useAtom } from 'jotai/react'

/**
 * A question the reader began to write in the feedback sheet, where nobody answers it: the
 * conversation takes it into its composer. Empty, it only puts the cursor there. Nothing is sent:
 * the reader reads it again and sends it.
 */
export const handedQuestionAtom = atom<string | null>(null)

export const handQuestionOver = (text: string) =>
  getDefaultStore().set(handedQuestionAtom, text.trim())

/** The composer's text once it has taken the question: a draft already there is kept above it. */
export const withHandedQuestion = (draft: string, question: string) =>
  draft.trim() && question ? `${draft.trimEnd()}\n\n${question}` : question || draft

/**
 * Opening Strobi may start a new conversation, and each conversation has a composer of its own:
 * the question waits until that is settled.
 */
const SETTLE_MS = 300

/** Mounted once, where the session lives: the question waits there for the conversation to show. */
export function useHandedQuestion(open: boolean, compose: (question: string) => void) {
  const [question, setQuestion] = useAtom(handedQuestionAtom)
  const take = useEffectEvent((text: string) => {
    setQuestion(null)
    compose(text)
  })
  useEffect(() => {
    if (question === null || !open) return
    const timer = setTimeout(() => take(question), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [question, open])
}
