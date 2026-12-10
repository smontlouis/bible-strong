# ADR-0126: Build custom reading plans from a synced recipe

## Status

Accepted (2026-12-10).

## Context

Readers want to build their own Bible reading plan: which books, canonical or chronological order,
how many reading days, which weekdays, how each day is cut, a daily psalm or proverb, and a reading
speed, with the time it takes each day. The plans published so far come from Firestore `plans`;
a reader's `myPlans` stay on the device and only `ongoingPlans` follow the account. A generated plan
of 365 days holds about 1,500 slices, too much to write into the user document on every change.

## Decision

- **The recipe is the plan.** `OngoingPlan.custom` keeps the choices (generator version, title,
  language, books, order, split, days, daily psalm, daily proverb, parallel testaments) and syncs
  with the participation. Any device rebuilds the same plan from it: `fetchPlan` builds a plan
  whose id starts with `custom-` instead of reading Firestore, and `updatePlans` never refetches it.
  No new collection or security rule.
- **The generator is deterministic and versioned** (`CUSTOM_PLAN_GENERATOR`). A change that would
  move readings between days needs a new version and keeps the old one for existing recipes.
- **Reading days, not calendar days.** `OngoingPlan.readingWeekdays` lists the weekdays read
  (0 = Sunday); day n is the n-th reading day from the start date, and reminders skip rest days.
  A plan read every day stores nothing.
- **One word table for every language**: Segond 1910 for the 66 books, Crampon 1923 for the
  deuterocanonical books, bundled in `customPlanData.json` with the section starts used to cut
  « par récits ». English minutes are counted 9 % longer. Speeds are 150, 200 and 250 words a minute.
- **Guardrails.** A plan whose heaviest day passes 3 hours is not created; the summary offers the
  shortest duration under that limit. Past one hour a day the plan is shown as demanding.
- **Our own chronology.** The chronological order is our table (`chronology.ts`), not another
  site's.

## Consequences

- A custom plan costs a few hundred bytes in the user document and appears on a new device
  as soon as its participation syncs.
- Resetting a custom plan keeps its participation (recipe and calendar) with no progress, since
  the plan has nowhere else to come back from.
- Changing the bundled word counts or the chronology changes existing plans unless the
  generator version is raised.
