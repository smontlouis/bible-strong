# ADR-0128: Record reading silently for « Mon parcours »

## Status

Accepted (2026-12-12). Phase 1 of « Mon parcours »: the reading journal is recorded, nothing of
it is shown yet.

## Context

The owner asked for a serious gamification of the application (design doc « Gamification
sérieuse : « Mon parcours » », 2026-12-12). The decisions taken with him:

- A screen « Mon parcours » with four tabs: Ma Bible (the 1 189 chapters, lit as they are read),
  Étapes (dated milestones per study verb, drawn as cairns), Série (a daily streak drawn as a lamp,
  Ps 119.105) and Cartes (the album of ADR-0090). No points, no level, no ranking, no time spent
  in the application, no count of Strobi conversations.
- Reading is detected automatically and invisibly. No « Lu » tick, nothing in the text: a reader
  who studies jumps around a chapter, and scrolling is not reading.
- A daily streak, never punitive: a missed day can be caught up within the next two days, one
  more chapter per missed day; an oil reserve, earned by each week of streak (at most two, never
  sold by Premium), covers a missed day on its own; no rest day. A streak that goes out never
  shows red, and the record and the year's total never drop.
- Detection must stay light: the owner worries about the performance of the reader.

What the application knows today: ADR-0090 still holds. It records no reading outside Reading
plans, and plans keep no dates. History is device-local, 50 chapters, cleared at logout. The
daily meditation tells PostHog only whether its stories were completed. Bible audio sends the
seconds of each stretch heard (`bible_audio_listened`). PostHog samples 10 % of devices
(ADR-0123), and `app_opened` gives the rhythm of readers: from 5 to 11 December 2026, 37 % of
native devices opened the application on one day, 63 % on two days or more, 4 % on all seven.

Every screen of « Mon parcours » needs dated reading first. So the first phase records it,
silently, so that the thresholds are measured on real readers before anything depends on them.

## Decision

### A chapter is read when it was both covered and given time

The Bible page measures, for the chapter of the main column:

- **Coverage**: a verse is covered once it stayed at least one second in the reading zone, the
  band of the page under the header and above the bottom quarter of the screen. Coverage is the
  share of the chapter's words that belong to covered verses.
- **Active time**: the seconds during which the page is in front (the tab grid closed), the
  application in the foreground, at least one verse in the reading zone, and the reader touched, scrolled, or pressed
  a key in the last 90 seconds.

A chapter is read when **coverage reaches 80 % and active time reaches 0.2 s per covered word**
(about 300 words a minute: 1 min 45 s for a chapter of 650 words, 6 minutes for Psalm 119).
Coverage and time add up over the visits of the last 7 days on the same device, so a chapter read
in two sittings counts. The chapter is dated the day it crosses both thresholds.

The page does not measure a passage shown for itself (a focus, a context), a book introduction, a
chapter in selection mode, or an error page: none of them shows a whole chapter.

Bible audio counts as reading: a chapter is read when 80 % of it was heard, counted as distinct
5-second stretches of the recording, or distinct verses for the device's voice, while the player
plays.

The thresholds are constants of `readingDetection.ts`, to be tuned once measured (below).

### Light by construction

- One IntersectionObserver for the verses of the main column, no work in any scroll handler. The
  interaction listeners (`pointerdown`, `touchstart`, `wheel`, `keydown`) are passive and only
  store a time.
- A one-second timer adds a second to each verse in the zone. It runs only while the page is in
  front, the application active and the reader not idle; it stops after 90 seconds without
  interaction and starts again on the next one.
- Nothing crosses the bridge per verse or per second: the page sends a summary of the visit of
  a chapter (its words, the covered verses with their words, the active seconds) when the reader
  leaves the chapter, the version, the Tab, or the application, and a checkpoint after each 30
  seconds of reading. The checkpoint exists because a Tab's page can be destroyed with its bridge
  before its last summary reaches the application (a new Bible Tab opened from the chapter
  picker, seen on the iOS simulator); it also dates a chapter the moment it is read. A visit of
  less than five seconds sends nothing.
- The application merges the summary into the chapter's progress (device storage, one small JSON
  value) and writes the journal once, when the chapter is read.

### The reading journal

The journal is an `activity` Redux slice, persisted, and, for an account, one Firestore document
per civil year in the `activity` subcollection of the user (`users/{uid}/activity/{year}`):

```ts
type ActivityYear = {
  /** Civil date → what the day held. */
  days: Record<string, { read?: true; audio?: true; meditation?: true; plan?: true }>
  /** Chapter key `book-chapter`, in the application's numbering → the dates it was read. */
  chapters: Record<string, Record<string, true>>
  /** Plan id → the civil date it was completed. */
  plans: Record<string, string>
}
```

- **Only flags**, merged with `setDoc(..., { merge: true })`: two devices writing the same day
  never overwrite each other, a write replayed by the offline queue changes nothing, and every
  write fits the queue's serializable intents (no `arrayUnion`, no `increment`). The map keys hold
  no dot.
- A day is the civil day of the device, and reading before 3 a.m. counts for the day before.
- A chapter read twice on one day is one date. First and last reading, number of readings,
  chapters per day are derived by selectors, never stored.
- The streak, its reserves, its caught-up and covered days are **not stored**: they are computed
  from `days` and `chapters`, deterministically, by the screen that shows them.
- A plan day completed (an element ticked or opened) marks the day `plan`; a plan whose last day
  is completed records its date in `plans`. The `plan` field of the user document is unchanged.
- The daily meditation marks the day `meditation` when its stories are seen to the end.
- The journal grows only. Logging out empties it on the device. An account listens to the
  document of the current year; a snapshot is merged into the local journal (a union), and the
  entries the server lacks (a guest's reading, a write lost before the queue) are written back,
  so a guest who signs in keeps what was read.

Phase 1 has no switch: like the history, the journal stays with the reader's own data. « Mon
parcours » v1 brings a setting to stop recording and to empty the journal.

### Measured before shown

Each end of visit, and each checkpoint that makes a chapter read, sends `chapter_reading_measured`
to PostHog (sampled as every event, ADR-0123): the chapter's words, the cumulated coverage in
percent, the cumulated seconds and those since the last summary, the number of visits, and whether
the chapter became read. No book, chapter, version or text. After
two or three weeks, the distributions of coverage and seconds per word fix the thresholds before
« Mon parcours » v1 shows anything.

With the dev tools (a development build, or the accounts of `devToolsAccess.ts` in any build),
« Debug lecture de chapitre » (Plus › Dev) draws these counts live over the
Bible page, with the edges of the reading zone: the meter's counts added to the progress stored,
judged by the application's own decision, and the last summary received with its result. The page
gets the stored progress and that result as a prop; nothing more crosses the bridge from the page,
and nothing is computed while it is off.

### What comes next

1. This phase: the journal, silent, sent by OTA (no native module).
2. Tune the thresholds on the measures.
3. « Mon parcours » v1: Ma Bible, Série with its lamp and oil reserves, and the reading reminder
   made aware of the streak (« Votre lampe attend la lecture d'aujourd'hui »), today's reminder
   withdrawn by the reconciler of ADR-0046 once the day is held.
4. Étapes: Approfondir (Strong, dictionary, cross-references) and Méditer, which need tracking of
   their own; Garder, Construire and Rencontrer are counted from existing data. Milestones are
   stored as a grow-only map, as cards are.
5. A Passion challenge before Easter 2027, then « Votre année dans la Parole » for 2027.

## Consequences

- Readers start to accumulate dated reading from the OTA on, without seeing it; history before it
  is not invented, except what existing data proves (notes, highlights, studies, cards).
- ADR-0090's « no reading outside Reading plans » no longer holds; its refusal of streaks is
  replaced, for the daily rhythm, by the lamp above. Cards keep their own rules.
- Reading on several devices adds up per day and per chapter, but the progress towards one
  chapter (coverage, seconds) stays on the device where it was measured.
- A year document grows to a few tens of KB for a heavy reader (1 189 chapters, 365 days), far
  under Firestore's limit; one listener per account, one write per chapter read or day marked.
- The thresholds will move once measured; the journal keeps dates, not measures, so a change of
  threshold never rewrites the past.
