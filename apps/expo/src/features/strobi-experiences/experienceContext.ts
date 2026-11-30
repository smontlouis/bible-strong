import type { ReadingContext } from '~features/study-assistant/conversations'
import {
  getStrobiExperience,
  isStrobiExperienceId,
  STROBI_EXPERIENCES_RESOURCE,
  type StrobiExperienceId,
} from './experiences'

const MAX_CONTENT = 12000

/** A passage the experience is about: the verse a Lectio starts from, a chapter to preach on. */
export type ExperiencePassage = {
  book: number
  chapter: number
  startVerse: number
  endVerse: number
  /** As the reader reads it: « Psaume 23:1 ». */
  reference: string
  /** The version its text comes from (LSG, BSB), when the text is known. */
  version?: string
  text?: string
}

/** What the reader sees of an experience, resolved in their language. */
export type ExperienceWords = {
  title: string
  /** Strobi's opening, the lines the app writes. */
  lines: string[]
  /** The answers offered under them. */
  replies: string[]
}

/**
 * The context pinned to an experience's conversation. The Worker recognises it by its active
 * context (`kind: 'experience'`, the experience's id as `sectionId`) and keeps its posture for
 * the whole conversation; an older Worker, which refuses that kind, gets the same request without
 * it (see `client.ts`), so `detail` and `content` say by themselves what the conversation is.
 */
export function experienceReadingContext({
  id,
  language,
  words,
  passage,
}: {
  id: StrobiExperienceId
  language: 'fr' | 'en'
  words: ExperienceWords
  passage?: ExperiencePassage | null
}): ReadingContext {
  const fr = language !== 'en'
  const opening = words.lines.join(' ')
  const lines = [
    `${fr ? 'Expérience Bible Strong' : 'Bible Strong experience'} « ${words.title} » (${id}).`,
    `${fr ? 'Message d’ouverture que Strobi a montré au lecteur' : 'Opening message Strobi showed the reader'} : ${opening}`,
    ...(words.replies.length
      ? [
          `${fr ? 'Réponses proposées au lecteur' : 'Answers offered to the reader'} : ${words.replies.join(' / ')}`,
        ]
      : []),
    ...(passage
      ? [
          passage.text
            ? `${fr ? 'Passage choisi' : 'Chosen passage'}${passage.version ? ` (${passage.version})` : ''} : ${passage.text} — ${passage.reference}`
            : `${fr ? 'Passage choisi' : 'Chosen passage'} : ${passage.reference}`,
        ]
      : []),
  ]
  const passageKey = passage
    ? `:${passage.book}-${passage.chapter}-${passage.startVerse}-${passage.endVerse}`
    : ''
  return {
    kind: 'experience',
    key: `experience:${id}${passageKey}`,
    label: words.title.slice(0, 500),
    detail: [
      `${fr ? 'Expérience « Avec Strobi » de Bible Strong' : 'Bible Strong « Avec Strobi » experience'} : ${words.title}`,
      `Ressource=${STROBI_EXPERIENCES_RESOURCE}; ${fr ? 'expérience' : 'experience'}=${id}; ${fr ? 'langue' : 'language'}=${fr ? 'fr' : 'en'}`,
      ...(passage ? [`passage=${passage.reference}`] : []),
    ]
      .join('. ')
      .slice(0, 500),
    content: lines.join('\n').slice(0, MAX_CONTENT),
    ...(passage?.version ? { bibleVersion: passage.version } : {}),
    opening: opening.slice(0, 500),
    activeContext: {
      kind: 'experience',
      resourceId: STROBI_EXPERIENCES_RESOURCE,
      sectionId: id,
      language: fr ? 'fr' : 'en',
      ...(passage
        ? {
            book: passage.book,
            chapter: passage.chapter,
            startVerse: passage.startVerse,
            endVerse: passage.endVerse,
            reference: passage.reference.slice(0, 200),
            ...(passage.version ? { bibleVersion: passage.version } : {}),
          }
        : {}),
    },
  }
}

/** The experience a pinned context opens, if it is one. */
export function experienceOf(context: ReadingContext | null | undefined) {
  const active = context?.activeContext
  return active?.kind === 'experience' &&
    active.resourceId === STROBI_EXPERIENCES_RESOURCE &&
    isStrobiExperienceId(active.sectionId)
    ? active.sectionId
    : null
}

/** The context's language, the one its words were written in. */
export const experienceLanguage = (context: ReadingContext): 'fr' | 'en' =>
  context.activeContext?.language === 'en' ? 'en' : 'fr'

/** A Lectio or a prayer whose verse is not chosen yet: the first question waits for it. */
export function awaitsVerse(context: ReadingContext | null | undefined) {
  const id = experienceOf(context)
  return Boolean(
    id && getStrobiExperience(id).chooser && context?.activeContext?.book === undefined
  )
}

/** The passage a pinned experience is about, if one was chosen. */
export function chosenPassage(
  context: ReadingContext | null | undefined
): ExperiencePassage | null {
  const active = context?.activeContext
  if (!active || active.kind !== 'experience' || !active.book || !active.chapter) return null
  return {
    book: active.book,
    chapter: active.chapter,
    startVerse: active.startVerse ?? 1,
    endVerse: active.endVerse ?? active.startVerse ?? 1,
    reference: active.reference ?? '',
    ...(active.bibleVersion ? { version: active.bibleVersion } : {}),
  }
}
