# ADR-0130: Prototype the « Confessions » section in dev, with its content in the repository

## Status

Accepted (2026-12-13). Nothing reaches readers yet: development builds, and since 2026-12-28 the
accounts that have the dev tools in the published app, their texts served by the media host.

## Context

A new section, « Confessions », explains what each Christian tradition believes and where they
differ: 34 doctrines in 7 groups, the position of 11 traditions on each, the share of Christians
whose tradition officially holds each position, and a longer page per doctrine (« Comprendre le
débat ») with each position explained, the passages each reads, the heart of the disagreement,
dates and verses. Every position is described from the tradition's own official texts.

The design was agreed on an HTML prototype. The content will still change a lot while it is
reviewed by a reader from each tradition, so publishing it now would mean many publications of a
text that is not final.

## Decision

- The section lives in `apps/expo/src/features/confessions` with four routes: `/confessions`
  (tabs Doctrines, Traditions, Comparer), `/confessions-doctrine`, `/confessions-tradition` and
  `/confessions-debate`. Each route redirects home where the section is closed. On
  native, More › Dev opens it.
- Readers see the section as « Une foi, des traditions » (en: « One faith, many traditions »);
  `confessions` stays the name in code and routes. Its entry is a card in Home › Explorer. The
  home row shows a selection of editorial entries and a « Tout voir » (title link, and a last tile
  on phones, as in « Avec Strobi ») that opens `/explore`, the page listing every entry. A new
  editorial entry is added to that page first; the home row stays short.
- The content is one JSON file per language, `content/confessions.<language>.json`, exported from the
  editorial source. Screens read it only through `useConfessions()`. Development builds read these
  files; no production bundle carries them.
- Since 2026-12-28 the published app reads the same files on the media host, like the daily readings
  (ADR-0118): `confessions/<language>/<hash>.json`, cached for a year, and `confessions/catalog.json`,
  cached an hour, which says the current ones. The app downloads the reader's language when the
  section first opens and keeps it for offline use; a correction is fetched behind the page and
  shown at the next launch, with no update of the app. `yarn resources:confessions:upload` puts them
  there. The files are public: whoever knows an address can read it.
- `ConfessionsGate` stands before every page: it sends home a reader to whom the section is closed
  (`useConfessionsOpen()`: development builds and the accounts of `devToolsAccess.ts`), and waits for
  the texts. The Explorer card follows the same rule.
- Shares are computed on the device (`confessionsLogic.ts`) from the population of each tradition
  and the weights of each position, so a figure is changed in one place.
- Two scales, each where it is fair. A doctrine page shows the share of Christians whose
  tradition holds each position, and under it the tradition or the number of traditions that
  hold it. A tradition's profile counts traditions, not believers: « Partagées avec d'autres
  traditions » and « Ses positions propres ». Weighting a profile by believers made the largest
  Church share « what most hold » by definition and left smaller ones defined by what they hold
  alone; counted in traditions, every tradition, the largest included, has positions of its own.
- The « Voir depuis une tradition » choice is a filter for the session (a Jotai atom). It is not
  stored and never synced.
- Lists of positions use one row model (`ShareRow`): the share on the left, a band of that width
  behind the row. No label is put next to a percentage.

## Consequences

- Content can be iterated freely: re-export the JSON, reload.
- A correction to the texts is an export, then an upload.
- The six translations were not read by native speakers; what is not translated yet stays in French.
