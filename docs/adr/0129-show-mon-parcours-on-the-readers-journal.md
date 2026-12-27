# ADR-0129: Show « Mon parcours » on the reader's own journal

## Status

Accepted (2026-12-13). « Mon parcours » v1, after the silent journal of ADR-0128.

## Context

ADR-0128 records the reading journal without showing it. The prototype of the screen (Ma Bible,
Étapes, Série, Cartes) was built on fake journals in development builds and settled with the owner
on the simulator. The owner asked for a v1 with all four tabs, the Étapes included, on real data,
behind a feature flag.

Two Étapes need data the application did not keep: Approfondir (Strong entries studied) and the
levels themselves, which must not drop when a reader deletes the highlight or the note that
reached them.

## Decision

### Behind two Remote Config keys

`journey_open` (default `false`) shows « Mon parcours » to every reader; `journey_beta_uids` lists
the Firebase uids that see it while it is closed. Closed, nothing of it shows: no screen entry, no
lamp in the home header, no announcement of the lamp, no notification of the lamp, and the reading
reminder is unchanged.
The journal records in every case, as ADR-0128 decided. The dev tools (development builds, and the accounts of `devToolsAccess.ts`) keep the prototype's
switch and its scenarios, plus « Mes données ».

### What each tab reads

- **Ma Bible and Série** derive from the journal, every year of it. An account listens to the
  current year (ADR-0128) and reads the past years once per session.
- **Étapes** count what the application keeps: Lire (distinct chapters of the journal), Garder
  (highlights), Annoter (notes, on the first verse they annotate), Construire (studies, by their
  creation), Approfondir (Strong entries, by the first day each was opened), Méditer (days of the
  meditation followed to its end), Persévérer (the lamp's days in a row), Rencontrer (cards of the
  album). The n-th item reaches threshold n; its day is the level's date. History before the
  journal is used where the data proves it (highlights, notes, studies, cards have dates).

### Two maps of first dates in the year document

```ts
type ActivityYear = {
  // ADR-0128: days, chapters, plans
  /** Strong entry → the civil date it was first opened. */
  words?: Record<string, string>
  /** Level of an Étape (`keep:10`) → the civil date it was first reached. */
  steps?: Record<string, string>
}
```

Like `plans`, each key keeps its earliest date and only moves earlier; merges, backfills and the
offline queue work as for the rest of the journal. A level reached is written once, in the
document of the current year whatever its date, so old notes do not create documents for old
years. A level whose items are gone stays reached, shown as « Niveau gardé ».

### The reader's say

There is no switch to stop recording (ADR-0128 had planned one; Stéphane found it of no use,
2026-12-13). The screen's menu empties « Mon parcours »: the journal of the device is emptied, and every year's document of the account is replaced by the time it was emptied (`clearedAt`). Another device that holds an older journal takes the account's year in its place instead of writing its copy back, so the reader's other devices empty too.
Notes, highlights, studies and cards are not touched.

### The lamp in the reminder

When « Mon parcours » is open to the reader, the daily reminder of a day the lamp waits for says
« Votre lampe attend la lecture d'aujourd'hui », and a day already held (a chapter read or heard,
the meditation, a plan's day) loses its daily reminder. Plan reminders are unchanged.

### What the lamp says (2026-12-21)

At the top of the screen, like a step reached and before it, the lamp announces what a thing done
on this device changed: the day held (« Votre lampe est allumée »); on a day that still owes a
missed day, the day held and what is left (« Encore un chapitre, la méditation ou un jour de plan
pour rattraper mardi »); the missed day caught up by the next thing; a reserve earned. A reserve
used while the reader was away (the day after a missed day's window closes) is announced once
when they come back, within a day. What sync brings from another device is not announced. The
words at the foot of a chapter are gone: everything is said at the top.

The lamp also sends notifications, planned with the reading reminders (same queue, ids
`reading:lamp:<date>` and `reading:lamp-reserve:<date>`), as if the reader did nothing more, for
today and the next two days, until the lamp would go out:

- at 8 p.m. while the lamp waits for the day (left to the daily reminder when that one is set at
  7 p.m. or later);
- at 8 p.m. on the last evening to catch up a missed day that no reserve will cover, even once
  the day is held (« Dernier jour pour rattraper mardi »);
- at 9 a.m. on the morning a reserve covered a missed day.

Anything done reschedules them, and the ones no longer true are withdrawn. A touch opens Série. An
item of the « … » menu of « Mon parcours », « Alertes de la série » (checked when on), stops them on
the device (on by default); turning them on asks for notifications when the device never allowed
them, and opens the system's settings when it refused them. No notification for a reserve earned:
it only comes from something done in the app, where the announcement says it.

## Consequences

- Turning the flag on needs no build; turning it off hides the screens, never the journal.
- Approfondir starts from the update that brings this ADR: Strong entries opened before are
  unknown. Dictionary and cross-references are not counted yet.
- Card names in Étapes come from the card catalogue, as in the album; until the catalogue is
  known, the name in the card id stands in.
- Thresholds of a « chapter read » still come from ADR-0128's measures; changing them never
  rewrites the journal.
