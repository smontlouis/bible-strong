# ADR-0126: Build custom reading plans from a synced recipe

## Status

Accepted (2026-12-10). Amended 2026-12-27: generator 2, with another chronological order and the
reader's own passages.

## Context

Readers want to build their own Bible reading plan: which Bible, which books, canonical or
chronological order, how many reading days, which weekdays, how each day is cut, a daily psalm or
proverb, and a reading speed, with the time it takes each day. The plans published so far come from Firestore `plans`;
a reader's `myPlans` stay on the device and only `ongoingPlans` follow the account. A generated plan
of 365 days holds about 1,500 slices, too much to write into the user document on every change.

## Decision

- **The recipe is the plan.** `OngoingPlan.custom` keeps the choices (generator version, title,
  language, Bible, books, order, split, days, daily psalm, daily proverb, and parallel testaments,
  which the wizard no longer offers but the generator still reads) and syncs with the
  participation. The title is the name the reader gives, else one the wizard writes; the recipe
  keeps it, so another device does not write a new one. The recipe also keeps the reading speed
  (`speed`) for the minutes the plan shows; the generator does not read it, so it changes neither
  the days nor the generator version, and a recipe without it reads as medium. Any device rebuilds
  the same plan from it: `fetchPlan` builds a plan whose id starts with `custom-` instead of
  reading Firestore, and `updatePlans` never downloads it. No new collection or security rule.
- **The generator is deterministic and versioned** (`CUSTOM_PLAN_GENERATOR`). A change that would
  move readings between days needs a new version and keeps the old one for existing recipes.
- **The plan has its Bible.** The first question is the version, the reader's default Bible
  preselected. It is kept in the recipe (`version`): the plan's passages open in it and the plan
  page counts their time in it, whatever the default Bible becomes. Its canon decides which books
  can be chosen, so the deuterocanon only comes with a Bible that has it, and a Bible of one
  Testament (Parole vivante, the Septuagint: `testament` in the version catalog) offers that one
  only. A recipe without
  `version` reads in the default Bible. The version does not change the days, so it does not raise
  the generator version.
- **Reading days, not calendar days.** `OngoingPlan.readingWeekdays` lists the weekdays read
  (0 = Sunday); day n is the n-th reading day from the start date, and reminders skip rest days.
  A plan read every day stores nothing.
- **One word table for every language**: Segond 1910 for the 66 books, Crampon 1923 for the
  deuterocanonical books, bundled in `customPlanData.json` with the section starts used to cut
  « par récits ». English minutes are counted 9 % longer. Speeds are 150, 200 and 250 words a minute.
- **One way to round minutes.** The plan page counts each passage at the plan's speed (medium for
  every other plan) and rounds to the nearest minute, one at least, as the wizard does. Its words
  come from the text loaded, not from the table, so a day can still differ by a minute.
- **Guardrails.** A plan whose heaviest day passes 3 hours is not created; the summary offers the
  shortest duration under that limit. Past one hour a day the plan is shown as demanding.
- **Our own chronology.** The chronological order is our table (`chronology.ts`), not another
  site's. Generator 2 reads Jeremiah by king, Ezekiel 1–24 before the fall of Jerusalem, Daniel
  along the kings it names, and David's psalms along his life; version 1's table stays for the
  plans built on it. Many psalms and some chapters have no known date: their place is a reading
  order, not a claim.
- **The reader's own passages** (generator 2). « Composer passage par passage » makes a list of
  chapters and verses in any order, in which a passage may come back. The recipe keeps it as a
  short text (`passages`: `19.2-4,43.3:1-21`), under 3 KB for the whole Bible in chronological
  order. The list is spread over `days`, cut by length, or, with `ownDays`, `;` separates the days
  the reader made (one passage a day is a day per line). `books` then names the books read, and
  `order` and `split` are not asked. The ready-made orders the list can start from are copied into
  it: a later chronology does not change it.

## Consequences

- A custom plan costs a few hundred bytes in the user document and appears on a new device
  as soon as its participation syncs.
- Resetting a custom plan keeps its participation (recipe and calendar) with no progress, since
  the plan has nowhere else to come back from.
- An app from before generator 2 ignores `passages` and rebuilds a composed plan as its whole books,
  and a new chronological plan in the old order, until it is updated. A built plan says which
  generator built it (`Plan.builtWith`): at launch, `updatePlans` builds again those made by an app
  older than their recipe.
- Changing the bundled word counts or the chronology changes existing plans unless the
  generator version is raised.
