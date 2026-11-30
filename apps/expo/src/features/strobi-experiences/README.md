# « Avec Strobi »

Eight preset Strobi conversations (2026-11-30), opened from painted cards: a row on the home,
after the reader's library, and the catalogue « Tout voir » (`/strobi-experiences`). The shared spec,
with the Worker, is `output/strobi-experiences/SPEC.md` (local); the validated prototype sits
beside it.

| id                                      | Family   | Opening answers               |
| --------------------------------------- | -------- | ----------------------------- |
| `lectio-divina`, `pray-passage`         | devotion | the verse chooser             |
| `encouragement`                         | devotion | three situations              |
| `compare-translations`, `debated-point` | study    | three passages or questions   |
| `prepare-sermon`, `lead-group`          | teaching | two passages, « Mon passage » |
| `tell-children`                         | teaching | three stories with an age     |

Ids are stable and never translated; the words live in i18n under `strobiExperiences.*`, the
paintings in `~assets/images/strobi-experiences/` (README and prompts there).

## How a conversation runs

1. A card calls `launchStrobiExperience`, which asks the root launcher for a new conversation
   (`requestAssistantConversation`) pinned to `experienceReadingContext` and titled with the
   experience's name: that name is the conversation's name in the history.
2. The thread shows Strobi's opening (`ExperienceOpening`), written by the app: nothing is sent,
   nothing is counted. Under it, `ExperienceReplies` offers the answers, only while the
   conversation is empty, the AI consent given and the composer usable.
3. Lectio and prayer start with the verse chooser: the verse of the day as the home shows it
   (`useTodaysVerse`), or « Un autre verset », which shows Strobi's « Lequel ? » and three
   suggestions here only (never stored). A reference typed in the composer counts too: the
   launchers' `onNew` passes the first answer through `useExperienceAnswer`.
4. The reader's first answer is the first question, and counts like any question. Before it goes,
   `session.answerOpening` swaps the pin for one holding the passage it names (with its text for
   Lectio and prayer, `withPassageText`); a story for children or a situation names none.
   « Mon passage » puts the cursor in the composer and sends nothing.

## Contract

The request's active context is `{ kind: 'experience', resourceId: 'strobi-experiences',
sectionId: <id>, language }`, plus `book`, `chapter`, `startVerse`, `endVerse`, `bibleVersion` and
`reference` once a passage is known. The reading context repeats the experience's name, Strobi's
opening, the answers offered and the chosen passage, so a Worker older than the experiences,
which refuses their kind with a 400 before counting anything, gets the same question again
without the active context (`client.ts`) and still answers in the frame.

An app older than the experiences cannot open a conversation started here (its message contexts
carry the new kind), as for the verse meditations: the history index still lists it.
