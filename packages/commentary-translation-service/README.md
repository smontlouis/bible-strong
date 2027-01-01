# Translations of the commentaries, made on demand

A Cloudflare Worker (ADR-0139): it has a section of a commentary translated by Claude the first time a
reader with Premium asks for it, then keeps the translation for the next ones.

`GET /v1/<target>/<commentary>/<source>/<book>/<chapter>/<verses>`, for instance
`/v1/fr/mhcc/en/43/3/1-8`. `<verses>` is the end of the identity of the section
(`createCommentarySectionId`). Every request carries the account's ID token, and the account's Premium
is asked of RevenueCat, **also for a translation that is already kept**: reading one is what Premium pays for.

| Status | Meaning                                                                                      |
| ------ | -------------------------------------------------------------------------------------------- |
| `200`  | `{ content, model }`, the HTML of the section in the language asked for                      |
| `202`  | `{ done, total }`: a long section is under way, ask again at once                            |
| `401`  | no valid account                                                                             |
| `403`  | the account has no Premium                                                                   |
| `404`  | no such section, or a work that may not be translated (`canTranslateCommentary`)             |
| `429`  | this account asks for too many new translations at once                                      |
| `502`  | the model, RevenueCat or the Resource API failed, or the section rests a minute after that   |
| `503`  | the letters of the day, or the three tries of this section, are spent: ask again tomorrow    |

| File         | What it does                                                                                |
| ------------ | ------------------------------------------------------------------------------------------- |
| `worker.ts`  | one translation at a time for a section, the letters of the day                             |
| `answer.ts`  | who may read, the original read from the Resource API, the translation kept or made         |
| `address.ts` | what an address asks for, where its translation is kept                                     |
| `pieces.ts`  | the HTML of a section cut into texts, and put back around their translations                |
| `making.ts`  | the texts gathered into requests, asked for again when a mark is lost                       |
| `claude.ts`  | the instructions and the request to Claude                                                  |

Claude is reached through Vercel AI Gateway, which speaks as Anthropic's Messages API does. What Sonnet
declines or cannot take goes to another Claude (`FALLBACK`).

The HTML never goes to the model: it receives texts where the tags inside a sentence are marks
(`<x1>…</x1>`). A translation whose marks are not those of the original is refused, so that it can add
neither a tag nor a link. When a text is missing from an answer, or has not the size of its original,
the whole answer is asked for again: on the first trial, Haiku had skipped a title, and every translation
after it stood in the place of its neighbour.

```sh
yarn workspace @bible-strong/commentary-translation-service test
yarn workspace @bible-strong/commentary-translation-service dev      # port 8799
yarn commentary-translations:worker:deploy
```

## Without paying

`node scripts/stand-in.mjs` stands for Claude and for the Resource API on port 8797. With this
`.dev.vars`, `dev` uses it, and neither an account nor Premium is asked for:

```
AI_GATEWAY_API_KEY=stand-in
REVENUECAT_API_KEY=stand-in
AI_GATEWAY_ADDRESS=http://localhost:8797
RESOURCES_API=http://localhost:8797
FIREBASE_PROJECT=*
```

The application reads the service at `EXPO_PUBLIC_TRANSLATIONS_URL`.

## Choosing the model

`yarn workspace @bible-strong/commentary-translation-service compare` translates four sections with
Sonnet and Haiku, with the code of the service, and writes them side by side in `comparison/` with what
each has cost. On 2027-01-01, in French, Sonnet gave four good texts for 9.6 cents (14,400 characters),
and Haiku cost twenty times less but lost a title and added words to a verse: Sonnet was kept. It needs `AI_GATEWAY_API_KEY` and is paid for.

After a change of `MODEL`, the translations already kept stay. Raise `RECIPE` (`address.ts`) to have
them all made again, and paid for again.

## Going online

1. Create the **private** bucket `bible-strong-commentary-translations-prod`. Never give it a public address.
2. Deploy the Worker.
3. Set its two secrets (`wrangler secret put`): `AI_GATEWAY_API_KEY`, a key of its own with
   a budget, so that translations never use up the credits of the assistant, and `REVENUECAT_API_KEY`, a V2 key
   with the `customer_information:customers:read` permission only.

`DAILY_LETTERS` bounds what a day can cost. `0` stops every new translation; those kept are still read.
