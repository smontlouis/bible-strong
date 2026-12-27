# ADR-0133: Serve the children's stories as files on the media host

## Status

Accepted

## Context

« Bible Strong Kids » holds 386 stories told to children, 315 cards of the people met in them, 2,073
painted pages and an illustrated path. Its texts existed in French and English, side by side in the
same files; the application speaks seven languages. The pictures weighed 287 MB in WebP, far too much
for the bundle, and a reader opens a few series at a time, often in a car or on holiday, away from
any network.

## Decision

- **On the public media host**, as the portraits (ADR-0089) and the daily readings (ADR-0118), under
  `kids/`. Every address holds the hash of its content and is cached for a year; only
  `kids/catalog.json`, cached an hour, changes. No Neon table, no API route, no Resource revision.
- **One index without words** (structure, path, and the hash, weight and ThumbHash of each picture),
  and **two files of words per language**: the titles, read by the path and the lists (50 KB), and
  the stories with the people's cards (800 KB). A reader downloads their own language only, and a
  language is added without touching the pictures.
- **AVIF** for the pages (900 px), covers, portraits and scenery: half the weight of the WebP for the
  same look. The painted strip and its drawn loops stay in WebP, faster to decode while a finger
  scrolls.
- **The application keeps** the words of the reader's language from the first opening, and the path,
  the covers and the portraits (about 20 MB) on Wi-Fi, in its documents, under the names of the media
  host. No ledger: a file name that holds a hash says whether it is current. A correction is fetched
  behind the page and shown at the next launch.
- **The pages are downloaded on request**, a series at a time on its page (about 4 MB) or all of them
  from the Downloads screen. Without them and without a network a story still reads, its pictures
  blurred previews.
- **Nothing kept and no network**: a page whose picture and letters come with the application says
  that the first opening needs a connection, and goes on by itself when it returns.
- The Web keeps no pack: the browser's cache stands in for it.
- **The stories read follow the account** (2026-12-27): the `kids` slice, synced as the
  `kidsStories` map of the user document, story id → when. It only grows. What was read before
  signing in goes to the account when its document comes, as the reading journal does (ADR-0128);
  signing out empties the device's copy. Downloads and reading settings stay on the device.

## Consequences

- Correcting a sentence costs a reader one file of 800 KB; repainting a page, that page alone.
- The files are public: whoever knows an address can read it, before the section itself is open.
- The workshop is `apps/resource-studio/workflows/kids-stories`; its texts and paintings live outside
  the repository. The five translations were made by machine and were not read by native speakers.
- The application's bundle grows by about 500 KB: four fonts, the banner and the dove.
