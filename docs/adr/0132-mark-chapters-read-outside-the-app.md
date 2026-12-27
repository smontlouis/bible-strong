# ADR-0132: Mark the chapters read outside the app

## Status

Accepted (2026-12-24). Extends the reading journal of ADR-0128 and « Mon parcours » (ADR-0129).

## Context

« Mon parcours » only knows what is read in Bible Strong. A reader who opens a paper Bible, or
another application, sees an empty map and a lamp that goes out. The owner asked to let readers mark those chapters,
in another colour.

The journal is made of flags that only grow, so that two devices merge without a conflict. A chapter
marked by hand can be marked by mistake: it must be possible to take it back.

## Decision

### The reader marks chapters on the map

« J'ai lu ailleurs », in « Lecture », opens the same map on its own page (`/journey/elsewhere`),
where a tap marks a chapter instead of opening it, and « Tout le livre » marks a book. One choice
goes with the chapters: today, yesterday, or before. We do not ask where the chapter was read.
Nothing is written until the reader saves.

### What it counts for

| | Map and percentage | Lamp and Série | « Lire » badge |
| --- | --- | --- | --- |
| Today, yesterday | yes | yes | yes |
| Before (no date) | yes | no | no |

Marking stops at yesterday for the Série: the lamp's own catch-up window is two days, and a series
rebuilt from memory would mean nothing.

A chapter read in the app takes over: it shows in the full colour, whether it was marked before or
after. A chapter read in both places on one day counts once.

### One colour, pale

A chapter or a day read elsewhere shows in a pale tone of the theme's primary (`elsewhereColor`).
The year of the Série used such a tone for the days caught up or covered by a reserve; those are now
outlined, as they hold no reading of their own.

A legend in « Lecture » and « Série » says what each square means. It counts nothing: how much was read
elsewhere does not matter, only that the reader understands the colours.

### One map in the year document, where the last word wins

```ts
type ActivityYear = {
  // ADR-0128, ADR-0129: days, chapters, plans, words, steps
  /** Chapter key → civil date, or `before` → the last thing said of it. */
  elsewhere?: Record<string, Record<string, { read: boolean; at: string }>>
}
```

A mark taken back is kept with `read: false`, and the later `at` wins in every merge. A mark is
always written later than the one it replaces, even when the device's clock is behind. A dated mark
goes to the document of its year, one without a date to the current year's. « Vider » empties it with
the rest of the journal.

The other maps keep their flags: marks are not added to `chapters`, which could never be undone.

## Consequences

- An older version of the application ignores `elsewhere`: its map and its lamp do not show these
  chapters, and it does not remove them from the account.
- `ChapterRecord.first` and `last` are now optional: a chapter marked « before » has no date.
- The security rules and the subcollection are unchanged.
