# ADR-0127: Write the changelog in Markdown and offer only the latest message

## Status

Accepted (2026-12-11).

## Context

The app showed its changelog in a bottom sheet that rose by itself whenever an entry was new: plain
text with emoji lists, typed by hand into the Firestore `changelog` collection. Bug fixes and
letters to every reader went through the same sheet, and a first start on a phone received up to
twenty old entries at once.

## Decision

- **Two kinds of entries.** An *update* tells what changed in a version and is never shown on its
  own: a green dot on « … » (on the account card in the sidebar) leads to the page « Nouveautés »
  (`/news`). A *message* is for every reader: the latest one not yet seen is offered once, as a
  small card above the tab bar (in the sidebar on a wide screen), which opens it whole. An older
  unseen message is never offered; it waits on the page.
- **The repository is the source.** One Markdown file per entry in `changelog/` (header + body,
  `.en.md` beside it for English), reviewed like code. `yarn changelog:publish` writes them to the
  Firestore collection `news`, publicly readable, with an `updatedAt` one millisecond apart per
  entry so the app downloads only what changed since its last start. Publishing needs no build.
- **The old collection stays for the old builds.** `changelog` is frozen; `--legacy` copies a new
  message there as plain text so builds before the page still see it. Its 102 entries were imported
  into `changelog/` with their exact dates.
- **What is new is counted on the device.** `seenNews` and a `newsBaseline` set at the first start
  live in device storage, not in the account (the old seen map was not synced either). A new reader
  starts at that moment; a reader of the old sheet starts at the last entry it showed them, so the
  imported history arrives as already seen.

## Consequences

- The Firestore rules need the `news` read rule deployed before the app reads it.
- A message about a feature that older builds lack carries `minVersion`.
- Covers are https addresses: the files are hosted outside the repository.
