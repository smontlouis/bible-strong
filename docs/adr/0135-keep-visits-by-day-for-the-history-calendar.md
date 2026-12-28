# ADR-0135: Keep Visits by Day for the History Calendar

## Status

Accepted

## Context

The History is a list of what was on screen. It keeps one entry per entity at its last visit, 50 per kind: opening John 3 on Friday takes it away from Monday. The reader also wants to see what they did on a given day, in a month calendar. The History alone cannot answer, and nothing past can be rebuilt from it.

Other things already carry their date: the Reading journal (ADR-0128, ADR-0132), highlights, notes and studies.

## Decision

- Visits are also recorded by civil day in a separate **Visit log**, on the device only, one storage key per day. It keeps the History's rules within a day: one entry per entity at its last visit, 50 per kind.
- A day ends at 3 a.m., as in the Reading journal, so that both agree on the day.
- The log starts once from the entries the History still holds, and has no retention limit: a day is a few kilobytes and is only read when its month is shown.
- Removing an entry from the History removes it from every day. Clearing the History, or ending the account session, clears the log.
- The calendar gathers a day when it is shown and stores nothing: Visit log, Reading journal, highlights, word annotations, notes and studies. A chapter both opened and read is one entry, which says it was read.
- Studies keep only their creation and last modification: they show on those two days.
- The month's numbers count chapters read or heard in the application. What was read elsewhere shows on its day and is not counted.
- The calendar is the default view. The list stays as it is, one tap away, and the view last chosen is kept.

## Consequences

- The calendar is only complete from the version that ships it: before, it shows what was dated.
- Another device shows the synced sources (journal, highlights, notes, studies) but not the visits made here.
- Bookmarks, links between verses and the children's stories are not in the calendar yet.
- The month grid (`common/ui/MonthGrid`) is shared with the reading plans' calendar.
