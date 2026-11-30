# ADR-0122: Keep Strobi's chapter introductions offline with a Bible

## Status

Accepted

## Context

Strobi introduces each chapter (the « Introduction » pill at its head): where the chapter stands,
its moments, what to look at, a question. The study assistant's service writes these introductions
once and stores them; the app asks it for one each time, signed in and online. All 1,189 chapters
are written in French and English, so the service never writes a new one for a reader: they are the
same for everyone, as Book introductions are (ADR-0121).

A reader who installs a Bible expects to read offline. Book introductions already follow any
installed Bible; Strobi's chapter introductions did not, so the pill failed without a network.

## Decision

The chapter introductions are also published as the `chapter-introductions` resource: one document
per chapter (`org` numbering) and language, `ChapterIntroductionDocument` in
`@bible-strong/resource-domain`, whose bounds are the assistant's own (`parseChapterIntro`). The
documents are those the service stores, each one passed through the service's import check when
exported (`bible-strong-ai`, `export-chapter-intros.mjs`).

- The resource is offline only. It has no Resource API route and no Neon table; an import records
  its publication without content. Online, the app keeps asking the study assistant.
- On iOS, Android and the desktop, the copy follows any installed Bible, with no Download row, for a
  reader who sees the assistant: only that reader is offered the pill. It follows the catalog, and
  leaves with the last Bible; the desktop installs its encrypted archive and reads it through the
  shared reader (`SHARED_ON_DESKTOP`, ADR-0107). The web, which installs no Offline copy, reads from
  the service.
- The app reads the installed copy first, online too, then the service. Reading the copy needs no
  account: these introductions are free and the same for every reader.

## Consequences

- An introduction corrected in the service's store reaches installed copies at the next
  publication of the resource.
- The copy weighs about 1.9 MB to download and 11 MB installed.
- Verse sheets stay online: there are 31,000 per language, and a new one is written for Premium.
