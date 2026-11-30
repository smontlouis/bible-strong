# ADR-0121: Introduce each book before its first chapter

## Status

Accepted

## Context

A reader arriving at a book needs to know what it is before reading it: who wrote it, for whom,
when and why, how it is built, what runs through it, and the people, places and events worth
knowing. Some of these are debated (the author of Isaiah, the date of Daniel), and the app already
gives several understandings by their claim where Christians disagree.

The reader moves chapter by chapter, by swipe, keyboard, footer and menu. Nothing in the app knows
a chapter 0. Tabs are synced through Firestore without validation, so an older build that receives
a tab on chapter 0 opens the "chapter not available" page. Verse keys use 0 already: 0:0 means
"nothing" and verse 0 is a psalm title. Audio advance, plans and Strobi's context all read the list
of chapters and reject a chapter below 1.

An introduction is the same for every Bible of a language and must be readable offline, with the
Bible a reader installed, whichever it is.

## Decision

Each book has a **Book introduction**, one document per book and language, published as the
`book-introductions` resource: bilingual, bare catalog id, no Download row, like `study-links`
(ADR-0094). Its documents follow `BookIntroductionDocument` in `@bible-strong/resource-domain`.
Verse positions in it are `org` (ADR-0120); the text numbers no verse. People, places and events are
named by identity (entity uniqueNames, timeline slugs) and the reader hides an identity it does not
know. A timeline event appears only when it belongs to the book's own time: dates that only a
reading of prophecy gives are never offered, so the introduction does not present one
understanding as fact. The documents are written ahead of time by a local model from the chapter
introductions and checked before publication; the prompt stays in the private assistant
repository.

The introduction is a reader position before chapter 1, not a chapter: a tab on it keeps
`selectedChapter: 1` and carries `bookIntro: true`. One helper computes the previous and next
position (Luke 24 → introduction of John → John 1), and every way of changing chapter goes
through it. The chapter lists stay without it, so audio goes from Luke 24 to John 1 and plans never
open an introduction. Its address is `/bible/:version/:book/introduction`.

The offline copy follows the catalog on its own on any device where a Bible is installed, and goes
with the last Bible.

## Consequences

An older build ignores `bookIntro` and opens the first chapter; it skips the resource's bare id.
Verse-keyed data never holds a chapter 0.

A reader may turn the introductions off between books in the reading settings; the book selector
still opens them.

The book overview videos move from the head of chapter 1 to the introduction.

Paintings and portraits stay on the media host; an introduction read offline shows its text and
falls back to the colour of its part of the Bible for images.
