# Voices of the children's stories, made on demand

A Cloudflare Worker (ADR-0138): it has a page of a story read by ElevenLabs the first time someone
listens to it, then keeps it on the media host.

`GET /v1/<language>/<story>/<page>` (pages from 1) answers the address, length, marks and words of the
page. `401`: this page must be made, ask again with an App Check token and the account's ID token.
`403`: only Premium may have it made (the first story of each series is for everyone). `404`: no such
page. `503`: the credits of the day, or the tries of this page, are spent, ask again tomorrow. `502`: ElevenLabs or RevenueCat
failed, or the page rests after a failure.

| File            | What it does                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------- |
| `worker.ts`     | the request, the page kept or made, one request at a time for a page, the credits of the day |
| `script.ts`     | what the workshop writes for a language (`build.py`, `live.json`)                            |
| `elevenlabs.ts` | one page read by `eleven_v4_turbo`, over its WebSocket                                       |
| `sound.ts`      | the silences lengthened, the times put back on the sound, one loudness for every page        |
| `loudness.ts`   | how loud a voice is heard, in LUFS                                                           |
| `page.ts`       | the seconds of the marks, words and hard sentences                                           |
| `making.ts`     | a page made from what is kept of it, or read, and how often it may be read                   |
| `encode.ts`     | mp3, mono: 128 kbit/s, and 48 for a slow connection                                          |

The App Check token, the account's Premium and the browsers allowed are checked by
`packages/worker-access`, as for the other services.

```sh
yarn workspace @bible-strong/kids-voice-service test
yarn workspace @bible-strong/kids-voice-service dev      # port 8798
yarn kids-voices:worker:deploy
```

A page that could not be told is refused before it is paid for (`tellable`). One whose reading fails, for
any reason, rests for a minute and is read three times a day at most; one whose voice says something else
than its text is given up after four readings, until its text changes.

What ElevenLabs read is kept as it came in `kids/takes/`: after a change in `sound.ts` or `page.ts`,
raise `RECIPE` (`address.ts`), and the pages are made again without paying for them twice.

Locally the bucket is empty: put `kids/audio.json` and `kids/scripts/<language>/<hash>.json` in it with
`wrangler r2 object put --local`. Nothing
vouches for an application there: set `FIREBASE_APP_CHECK_ALLOWED_APP_IDS` to `*` in `.dev.vars`, which
also leaves Premium out. `.dev.vars` holds `ELEVENLABS_API_KEY`; every page made is paid for,
0.22 credit a character. `ELEVENLABS_ADDRESS` may point to a stand-in that replays a recorded page. The
application reads the service at `EXPO_PUBLIC_KIDS_VOICES_URL`.

Two secrets in production (`wrangler secret put`): `ELEVENLABS_API_KEY`, and `REVENUECAT_API_KEY`, a V2 key
with the `customer_information:customers:read` permission only.
