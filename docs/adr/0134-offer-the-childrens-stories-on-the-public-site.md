# ADR-0134: Offer the children's stories on the public site

## Status

Accepted

## Context

« Bible Strong Kids » holds 386 illustrated stories, 38 series and 315 people, in seven languages, as
files on the media host (ADR-0133). Only the application showed them. A parent who looks for a Bible
story for a child in a search engine could not find them: the study workspace is not indexed.

French and English were written and read by the owner. The five other languages were translated by
machine, and nobody who speaks them has read them yet.

## Decision

### A public section

The stories are a public section of `apps/site`, server-rendered and kept by the page cache
(ADR-0084), like the atlas (ADR-0091).

| Route | Page |
| --- | --- |
| `/kids` | sends the reader to the entry in the language of their browser, English otherwise |
| `/kids/:language` | the entry: the best-known stories, the ages, every series by period, the people |
| `/kids/:language/:slug` | one story, read in full with its pictures |
| `/kids/:language/series/:slug` | the stories of a series |
| `/kids/:language/ages/4`, `/6`, `/8` | the stories told from an age |
| `/kids/:language/people/:slug` | a person and their stories |

### Readable addresses that never move

A slug is written once, from the title in the language of the page, in
`features/kids/kidsAddresses.json` (`scripts/kids-addresses.mjs`). The script only adds: correcting a
title leaves its page where it is. The file belongs to the server; the pages' script never holds it.

### Languages open one at a time

The pages exist in the seven languages. `KIDS_INDEXED_LANGUAGES` (`features/kids/kidsLanguages.ts`)
is the only switch for the search engines: French and English at first (owner's decision,
2026-12-27). The pages of the others are `noindex, follow`, out of the sitemaps, and nobody's
alternate. A language joins the list once someone who speaks it has read it.

A person met in fewer than three stories keeps their page and is not indexed: it says too little.

### Where each part comes from

The site reads the files of the media host, the catalogue once an hour per server instance; nothing
is asked of the Resource API. `KIDS_MEDIA_BASE_URL` names another folder in development. A page
that cannot read them fails and is not kept.

The share images cannot read AVIF: the workshop makes a JPEG of each cover, at
`kids/share/<story>.<hash of the painted page>.jpg`. It must be on the media host before the site
that names it is deployed.

### Hard stories

A story with a warning says it to the parent first, and the hard sentences can be hidden. They are
never taken out of the page, and never quoted in a description.

### Leading to the stories, and to the application

- A chapter of the Bible lists the stories told from it, and the atlas page of a person leads to
  their page among the stories. Both wait two and a half seconds at most, then go without.
- « Open Kids » leads to the story in the study workspace.
- The section is not in the application links (ADR-0082) and shows no Safari banner until the
  installed application has the stories: the link would open an application without them.

## Consequences

- A corrected story reaches the site when its pages are rendered again: after a deployment, or with
  `yarn site:pages:refresh`, else within a month.
- A new story, series or person needs the script to be run; until then it answers at its identity
  (`/kids/fr/jonas-1`), an address that would then change. Run it before the files are put online.
- Turning on the application links once the phones have the stories is a change to
  `features/appLinks` and `src/routes/__root.tsx`.
