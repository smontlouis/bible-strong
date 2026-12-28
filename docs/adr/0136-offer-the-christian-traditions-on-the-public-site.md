# ADR-0136: Offer « Une foi, des traditions » on the public site

## Status

Accepted

## Context

« Une foi, des traditions » (ADR-0130) presents what eleven Christian traditions believe on 34
doctrines, from their official texts. It is open to every reader of the application, and its texts
are files of the media host, one per language. Nothing of it could be found by a search engine: the
study workspace is not indexed.

The owner reads French and English. The five other languages were translated by machine, and nobody
who speaks them has read them yet.

## Decision

### A public section

The section is a public section of `apps/site`, server-rendered and kept by the page cache
(ADR-0084), like the children's stories (ADR-0134).

| Route | Page |
| --- | --- |
| `/traditions` | sends the reader to the entry in the language of their browser, English otherwise |
| `/traditions/:language` | the entry: the traditions, the doctrines by theme, why the page exists, where the percentages come from |
| `/traditions/:language/doctrines/:slug` | a doctrine: every position explained, the passages and their readings, the history |
| `/traditions/:language/:slug` | a tradition as it tells itself, then the positions it holds |
| `/traditions/:language/compare` | two traditions side by side, `?a=cat&b=orth` |

A doctrine takes one page, where the application has two (the positions, then « Comprendre le
débat »): a reader who arrives from a search has everything under one address.

The 55 pairs of the comparison are too alike to be offered one by one: the bare page is indexed, and
a page with a pair asks not to be.

### Counted in one place

The description of the files, the share of a position and the closeness of two traditions live in
`@bible-strong/resource-domain/confessions`. The application and the site count with the same code,
so a figure is the same on both.

### Readable addresses that never move

A slug is written once, from the title in the language of the page, in
`features/confessions/confessionsAddresses.json` (`scripts/confessions-addresses.mjs`). The script
only adds: correcting a title leaves its page where it is.

### Languages

The pages exist in the seven languages. `CONFESSIONS_INDEXED_LANGUAGES`
(`features/confessions/confessionsRoutes.ts`) is the only switch for the search engines: French and
English (owner's decision, 2026-12-28). The pages of the others are `noindex, follow`, out of the
sitemap, and nobody's alternate. A language joins the list once someone who speaks it has read it.

The languages, their names, their Bibles and the language menu are shared with the children's
stories (`features/resources/contentLanguages.ts`, `LanguageMenu.tsx`).

### References

A reference is understood from the English file, whose books the site knows by name, and opens the
Bible of the page's language. The files number a few passages as the French Bibles do: the page
writes the number of the Bible it opens (Isaiah 9:5 is 9:6 in the King James).

### A way to report a mistake

Every page ends with « Signaler une erreur », a letter to the address of the legal pages that
already names the page. A text about someone's faith must be easy to correct.

### Where the texts come from

The site reads the files of the media host, the catalogue once an hour per server instance; nothing
is asked of the Resource API. `CONFESSIONS_MEDIA_BASE_URL` names another folder in development.

## Consequences

- A corrected text reaches the site when its pages are rendered again: after a deployment, or with
  `yarn site:pages:refresh`, else within a month.
- A new doctrine or tradition needs the script to be run before its file is put online; a new
  tradition also joins the list the comparison accepts (`confessionsRoutes.ts`).
- The section is not in the application links (ADR-0082) and shows no Safari banner until the
  installed applications have it.
