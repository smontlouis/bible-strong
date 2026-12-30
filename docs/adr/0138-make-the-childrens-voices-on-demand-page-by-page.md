# ADR-0138: Make the children's voices on demand, page by page

## Status

Accepted

## Context

The French voices of the stories (ADR-0137) are made ahead: 386 stories, about 260,000 ElevenLabs
credits. Six more languages made the same way would cost far more than their listeners need today. A
listener may also leave a story in its middle: what has been paid for by then must not be lost, and
the rest must not be paid for.

Three facts were measured on « Elijah and the ravens »:

- `eleven_v4_turbo` costs half of `eleven_v4`, and gives a page of 15 to 20 seconds in 3 to 5 seconds.
- Asked for a whole story at once, it takes 7 to 9 seconds to begin; for one page, under one second.
- The times of its letters come up to 0.8 second late, but its silences are really in the sound.

## Decision

### The page is what is made and kept

`packages/kids-voice-service` is a Cloudflare Worker that answers
`GET /v1/<language>/<story>/<page>`. The first listener of a page has it made; it is then a file of the
media host, as the voices made ahead, for everyone. Its address holds a digest of its text and
voice: a corrected text makes its own page again and no other.

- A page begun is finished and kept, even when its listener leaves.
- Two listeners at once share one request, through a Durable Object for each page.
- The page is answered once it is whole, not sound by sound. The wait is of about five seconds, once,
  for the first listener of the first page; it keeps one simple file, and a player that can go back.

The service gives a page what the workshop gives a story: longer silences after the sentences (never a
slower voice), the seconds of the marks and of the words, one level. It matches the silences of the
sound with the punctuation, which puts the late letters back without listening again.

A fixed gain for each voice was not enough: with the real voices, two pages of one story were up to
4 dB apart, and some were 5 dB too soft. The service measures each page and brings it to the loudness
of the voices made ahead.

What ElevenLabs read is kept as it came, beside the page (`kids/takes/`, about 2 MB a page). Changing
the silences or the level later makes the pages again without paying for them twice.

The same reading gives two files, the usual one and a light one for a slow network (ADR-0137): the
second costs no credit.

### The workshop still writes what is read

`build.py` writes, for the languages of `live.json`, a **script** (`kids/scripts/<language>/`): the
pages with their directions and marks, checked against the texts of the application. The service reads
nothing else, and never a text sent by a client: it cannot be used to make a voice say something else.

### The player plans, then learns

The voice document of such a language holds **planned** pages, whose times are guessed from their
length. The score is laid on the whole story from the start; as each page comes, the real times replace
the guesses, and what is already heard keeps playing. The player asks for the page being told and for
the next one only, and not while a reader leafs through the story. When the next one is late, everything waits
for it. The last 400 pages heard on a phone stay there with their descriptions, and are heard again without
a network. Keeping a series offline never has pages made.

A story is told either by one file or page by page, language by language and story by story: English has
both.

### What it may spend

- A page already made is public. Making one needs App Check, as the resources do.
- Making one also needs Premium, except for the first story of each series: the service reads the uid in
  the account's ID token and asks RevenueCat (ADR-0110). The application never decides it alone, so nobody
  without Premium can spend credits beyond those first stories.
- A Durable Object counts the credits of the day and stops at `DAILY_CREDITS` (no limit since 2026-12-30); an address is limited to
  twelve pages a minute.
- What fails is counted too, since it may be paid for: after a failure a page rests for a minute, it is read
  three times a day at most, and never again after four voices that said something else.
- Removing `scripts` from `kids/audio.json` stops every new page at once.

## Consequences

- A language opens when the marks are placed in its texts, and its voices are paid for only when somebody
  listens.
- Nobody hears a page before the first listener does. The checks of the workshop (each word heard
  again) do not exist here; a stray sound at the end of a page is cut only when a silence precedes it.
- The first story of a series can still be made ahead in a language, so that it starts at once.
- The voice of a page may differ a little from that of the page before, since each is read on its own.
