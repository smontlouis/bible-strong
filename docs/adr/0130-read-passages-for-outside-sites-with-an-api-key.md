# ADR-0130: Read passages for outside sites with an API key

## Status

Accepted (2026-12-20).

## Context

A ministry building its own web application asked to show Bible passages from Bible Strong:
send a reference as a reader writes it (`Jean 3:16`), choose the Bible, get the text and the
Bible Strong address that opens the passage in the application or on the site.

The Resource API already reads verses (`/v1/bibles/:version/verses`), and its reads are public
(ADR-0065), but it is not made for an outside site: it takes verse keys (`43-3-16`), not a
reference; it answers no copyright notice; and its CORS list holds the pages of Bible Strong
alone, so a page on another domain cannot read it. It also has no notion of who reads.

## Decision

### One route, `GET /v1/embed/passage`

`ref` is a reference in French or in English, read by the reference parser of the repository
(French first, then English): a verse, a range of verses or a whole chapter of one book.
Several passages, or a range over several chapters, are refused with 400. `version` names the
Bible by its identity or its path slug, in any case (`LSG`, `lsg`, `lxx-fr`). `language`
(`fr` by default) is the language the answer names the passage in, so a French reference can be
shown with the NIV under its English name.

The answer gives the passage's label and OSIS reference, the verses that have text and the same
text as one paragraph, the Bible's identity, revision and copyright notice (the `attribution` of
its publication), and the address of the public page, built as the site spells it (ADR-0053):
`https://bible-strong.app/bible/lsg/john/3/16`. That page opens the installed application
(ADR-0082).

The route reads one chapter, like the chapter route, and is kept in the edge cache under the
revision of that Bible, like the other reads.

### An API key per outside site, checked by the Worker

The Worker asks for a key on every path under `/v1/embed/`, before the cache and the rate
limits: `x-api-key` header, or `key` in the query for a page that cannot send a header. Without
a known key it answers 401, so that an outside site never reads through this route without one.
The cache key leaves the API key out: every site shares the answers.

The keys live in the `EMBED_API_KEYS` secret of the Worker, a JSON array of entries
`{ client, keySha256, origins?, versions? }`. It keeps the SHA-256 of each key, never the key.
`origins` lists the pages that may read with the key and `versions` the Bibles it may read; both
default to `*`, every page and every Bible, as the owner asked. A page or a Bible outside its
entry gets 403. A request sent by a server names no page and is judged on its Bible alone.
`yarn workspace @bible-strong/resource-service embed:key <client>` creates a key and prints its
entry. Revoking a key removes its entry.

A preflight carries no key: under `/v1/embed/` it is answered for any page. Answers are sent with
the origins of the key's entry. The other routes keep the CORS list of Bible Strong.

Each request through a key is logged with the name of its client. The reads still count against
the limits per address of every read (ADR-0065).

## Consequences

- An outside site can show and link passages without copying a Bible. Bible Strong knows who
  reads, and can narrow or revoke a key without a deployment of the Worker's code.
- A key used by a page is visible in that page. Its `origins` restrict browsers only; a server
  can copy it. Narrowing `versions` is the protection that holds.
- Every Bible is open to every key by default, copyrighted ones included (NIV, NBS, S21…).
  Their publishers' terms, not this service, decide what a site may show: Biblica, for example,
  lets the NIV be quoted without permission only within its limits (500 verses, less than a
  quarter of the work, the notice beside the text) and licenses web sites separately. The owner
  chose to start open and to narrow the entries himself.
- The Node runtime (local development) serves the route without asking for a key.
