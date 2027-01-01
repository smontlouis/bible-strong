# ADR-0139: Translate the commentaries on demand, for Premium

## Status

Accepted

## Context

Most commentaries of Bible Strong exist in English only, and the application speaks seven languages.
Readers ask for them in theirs (issue #744). Translating every work into every language ahead would cost
far more than what is read, and many works may not be translated at all.

The voices of the children's stories (ADR-0138) already work this way: made for the first who asks,
kept for the others.

## Decision

### A section is what is translated and kept

`packages/commentary-translation-service` is a Cloudflare Worker that answers
`GET /v1/<target>/<commentary>/<source>/<book>/<chapter>/<verses>`. It reads the original from the
Resource API itself: no text ever comes from a client, so it cannot be used to translate anything else.
The address of a translation holds a digest of its original, so that a corrected text, and only that one,
is translated again.

- A translation begun is finished and kept, even when its reader leaves.
- Readers who ask at the same time wait for the same translation, through a Durable Object a section.
- The parts of a long section are kept as they come: a failure never pays twice for what was done.

### Always behind Premium, kept or not

Each request proves the account and its Premium (RevenueCat), also when the
translation was already made for somebody else. Translations are therefore in a private bucket, not on
the media host, and their answers are never cached on the way. This differs from the voices of the
stories, whose pages are public once made.

App Check is not asked for. The voices need it because the first story of each series is made without an
account; here Premium is the barrier already, and a subscriber whose device fails the attestation must
still read what they pay for. What it would prevent, a subscriber who asks for everything with a script,
is bounded by the rate limit of the account and by the letters of the day.

### Only the works that may be translated

`canTranslateCommentary` (`packages/resource-catalog`) decides, for the service and for the button alike:
the public domain, CC0, CC BY and CC BY-SA. Works that reserve their rights, or forbid derived or commercial uses, are
left out, among them the SDA Bible Commentary and the extracts of Ellen White until a written agreement
allows it. A work that has its own edition in a language is not translated into it.

### The model never holds the HTML

The service cuts a section into texts and replaces the tags inside sentences with numbered marks. A
translation must bring back the same marks and a likely size; else it is asked for again, then given up. The model can
neither add a tag nor change a link.

Claude is reached through Vercel AI Gateway, where the project already has an account: one bill, the prices
of the provider, and a budget for the key of this service.

### What the reader sees

A bar above the text offers the translation, with Strobi, and the star of Premium for those who do not
have it. A translated text says that an AI made it, leads back to the original, and names the licence of
the original where there is one. Having asked once, the reader finds the next sections of that commentary
translated, until they ask for the original.

### What it may spend

`DAILY_LETTERS` bounds the letters sent in a day, an address is limited to twenty new requests a minute,
and a section that fails is tried three times a day at most.

Sonnet costs about 0.7 cent for a thousand characters (measured on four sections in French), so 1 to 7
cents for a usual section. Haiku costs twenty times less, but lost a title and added words to a verse.

## Consequences

- The first reader of a section waits: a few seconds for most, one or two minutes for the longest.
- Nobody checks a translation before it is read. The note under the text says so.
- Translations need a network: an offline copy of a commentary stays in its language.
- RevenueCat is asked at every section read. When it fails, translations fail with it, and the original
  is still there.
- Opening a work is a change of its rights in the catalog, once its owner has agreed.
